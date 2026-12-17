// @vitest-environment node
// POST /api/checkout on a REAL Postgres database (PGlite) with the real
// requireUser and signed session cookies. Only Stripe's network call is
// replaced, so we can see exactly what would be sent to Stripe.
import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { users } from '../../src/db/schema.ts'
import checkout, { config } from '../functions/checkout.ts'
import { getDb } from '../lib/db.ts'
import { createSessionToken } from '../lib/session.ts'

const create = vi.fn()
vi.mock('stripe', () => ({
  default: class {
    checkout = { sessions: { create } }
  },
}))
vi.mock('../lib/db.ts', () => ({ getDb: vi.fn() }))

const SITE = 'https://dev--site.netlify.app'
const PRICE = 'price_1ServerSide123'
const ANN = '11111111-1111-4111-8111-111111111111'
const BEN = '22222222-2222-4222-8222-222222222222'
const STRIPE_URL = 'https://checkout.stripe.com/c/pay/cs_test_abc'

let client: PGlite
let db: ReturnType<typeof drizzle>
const cookies: Record<string, string> = {}
let errorLog: ReturnType<typeof vi.spyOn>

function stubSettings() {
  vi.stubEnv('SESSION_SECRET', 'test-secret-that-is-long-enough-1234567890')
  vi.stubEnv('APP_URL', SITE)
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_unit_tests_only')
  vi.stubEnv('STRIPE_PRICE_ID', PRICE)
}

beforeAll(async () => {
  client = new PGlite()
  db = drizzle(client)
  await migrate(db, { migrationsFolder: 'drizzle' })
  await db.insert(users).values([
    { id: ANN, googleSub: 'google-ann', email: 'ann@example.com', name: 'Ann' },
    { id: BEN, googleSub: 'google-ben', email: 'ben@example.com', name: 'Ben' },
  ])
  vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>)
  stubSettings()
  cookies.ann = `session=${await createSessionToken(ANN)}`
  cookies.ben = `session=${await createSessionToken(BEN)}`
}, 30_000)

beforeEach(async () => {
  stubSettings()
  create.mockReset().mockResolvedValue({ id: 'cs_test_abc', url: STRIPE_URL })
  await db.update(users).set({ isPremium: false })
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  errorLog.mockRestore()
})
afterAll(async () => {
  await client.close()
})

function post(
  who: 'ann' | 'ben' | null,
  body: unknown = {},
  headers: Record<string, string> = {},
) {
  return checkout(
    new Request(`${SITE}/api/checkout`, {
      method: 'POST',
      headers: {
        origin: SITE,
        'content-type': 'application/json',
        ...(who ? { cookie: cookies[who]! } : {}),
        ...headers,
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  )
}

test('is served at /api/checkout', () => {
  expect(config.path).toBe('/api/checkout')
})

describe('1. success', () => {
  test('200 with the Checkout URL, for the server-side price and the caller', async () => {
    const res = await post('ann')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ url: STRIPE_URL })
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(create).toHaveBeenCalledTimes(1)
    expect(create).toHaveBeenCalledWith({
      mode: 'payment',
      line_items: [{ price: PRICE, quantity: 1 }],
      client_reference_id: ANN,
      metadata: { purpose: 'premium' },
      success_url: `${SITE}/premium?checkout=success`,
      cancel_url: `${SITE}/premium?checkout=cancelled`,
    })
  })

  test('Stripe is never sent the user’s email or name', async () => {
    await post('ann')
    const sent = JSON.stringify(create.mock.calls[0])
    expect(sent).not.toContain('ann@example.com')
    expect(sent).not.toContain('Ann"')
  })
})

describe('2. invalid input: 400, and Stripe is never called', () => {
  test.each([
    ['a price chosen by the browser', { priceId: 'price_cheap' }],
    ['an amount chosen by the browser', { amount: 1 }],
    ['a user id chosen by the browser', { userId: BEN }],
    ['broken JSON', '{"priceId":'],
    ['no body at all', ''],
  ])('%s', async (_label, body) => {
    const res = await post('ann', body)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid request.' })
    expect(create).not.toHaveBeenCalled()
  })
})

describe('3. not logged in', () => {
  test('401 and Stripe is never called', async () => {
    const res = await post(null)
    expect(res.status).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })

  test('a forged cookie: 401', async () => {
    const res = await post(
      null,
      {},
      { cookie: 'session=eyJhbGciOiJIUzI1NiJ9.e30.bad' },
    )
    expect(res.status).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })
})

describe('4. someone else', () => {
  test('each user can only ever pay for themselves', async () => {
    await post('ben')
    expect(create.mock.calls[0]![0].client_reference_id).toBe(BEN)
  })

  test('another website cannot start a checkout (CSRF): 403', async () => {
    const res = await post('ann', {}, { origin: 'https://evil.example' })
    expect(res.status).toBe(403)
    expect(create).not.toHaveBeenCalled()
  })
})

describe('Premium and settings', () => {
  test('already Premium: 409, no second payment', async () => {
    await db.update(users).set({ isPremium: true }).where(eq(users.id, ANN))
    const res = await post('ann')
    expect(res.status).toBe(409)
    expect(create).not.toHaveBeenCalled()
  })

  test('a LIVE key: refuses to run (500), creates nothing, never logs the key', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_must_never_be_used')
    const res = await post('ann')
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({
      error: 'Something went wrong. Please try again.',
    })
    expect(create).not.toHaveBeenCalled()
    const logged = errorLog.mock.calls.flat().join(' ')
    expect(logged).toContain('STRIPE_SECRET_KEY must be a Stripe TEST key')
    expect(logged).not.toContain('sk_live_must_never_be_used')
  })

  test.each([
    ['STRIPE_SECRET_KEY', ''],
    ['STRIPE_PRICE_ID', ''],
    ['STRIPE_PRICE_ID', 'not-a-price'],
  ])('%s = "%s": 500 and nothing is created', async (name, value) => {
    vi.stubEnv(name, value)
    expect((await post('ann')).status).toBe(500)
    expect(create).not.toHaveBeenCalled()
  })

  test('if Stripe fails: 500 with a generic message', async () => {
    create.mockRejectedValueOnce(new Error('Stripe is down: secret details'))
    const res = await post('ann')
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('secret details')
  })

  test('GET is not allowed (405)', async () => {
    const res = await checkout(new Request(`${SITE}/api/checkout`))
    expect(res.status).toBe(405)
    expect(res.headers.get('allow')).toBe('POST')
  })
})

describe('production has no payments (Stripe is a dev/staging sandbox)', () => {
  test('APP_ENV=production: 404 for a signed-in user, Stripe never called', async () => {
    vi.stubEnv('APP_ENV', 'production')
    const res = await post('ann')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      error: 'Payments are not available on this site.',
    })
    expect(create).not.toHaveBeenCalled()
  })

  test('even with no Stripe settings at all, production answers 404 (not 500)', async () => {
    vi.stubEnv('APP_ENV', 'production')
    vi.stubEnv('STRIPE_SECRET_KEY', '')
    vi.stubEnv('STRIPE_PRICE_ID', '')
    expect((await post('ann')).status).toBe(404)
    expect(errorLog).not.toHaveBeenCalled()
  })

  test.each(['development', 'staging', 'local'])(
    'APP_ENV=%s: payments work',
    async (env) => {
      vi.stubEnv('APP_ENV', env)
      expect((await post('ann')).status).toBe(200)
    },
  )
})
