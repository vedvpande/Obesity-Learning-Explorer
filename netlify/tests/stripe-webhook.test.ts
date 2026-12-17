// @vitest-environment node
// The Stripe webhook on a REAL Postgres database (PGlite) with the real
// migration, and REAL Stripe signatures made with Stripe's own library.
import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import Stripe from 'stripe'
import { stripeEvents, users } from '../../src/db/schema.ts'
import webhook, { config } from '../functions/stripe-webhook.ts'
import { getDb } from '../lib/db.ts'

vi.mock('../lib/db.ts', () => ({ getDb: vi.fn() }))

const SECRET = 'whsec_test_secret_for_unit_tests_only'
const SITE = 'https://dev--site.netlify.app'
const ANN = '11111111-1111-4111-8111-111111111111'
const BEN = '22222222-2222-4222-8222-222222222222'
const stripe = new Stripe('sk_test_unit_tests_only')

let client: PGlite
let db: ReturnType<typeof drizzle>
let errorLog: ReturnType<typeof vi.spyOn>

beforeAll(async () => {
  client = new PGlite()
  db = drizzle(client)
  await migrate(db, { migrationsFolder: 'drizzle' })
  vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>)
}, 30_000)

beforeEach(async () => {
  vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_unit_tests_only')
  vi.stubEnv('STRIPE_WEBHOOK_SECRET', SECRET)
  await db.delete(stripeEvents)
  await db.delete(users)
  await db.insert(users).values([
    { id: ANN, googleSub: 'google-ann', email: 'ann@example.com', name: 'Ann' },
    { id: BEN, googleSub: 'google-ben', email: 'ben@example.com', name: 'Ben' },
  ])
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  errorLog.mockRestore()
})
afterAll(async () => {
  await client.close()
})

// A Stripe event, written the way Stripe writes it (pretty-printed JSON).
function eventJson({
  id = 'evt_test_1',
  type = 'checkout.session.completed',
  livemode = false,
  session = {},
}: {
  id?: string
  type?: string
  livemode?: boolean
  session?: Record<string, unknown>
} = {}) {
  return JSON.stringify(
    {
      id,
      object: 'event',
      type,
      livemode,
      api_version: '2026-11-18.endive',
      created: Math.floor(Date.now() / 1000),
      data: {
        object: {
          id: 'cs_test_1',
          object: 'checkout.session',
          mode: 'payment',
          payment_status: 'paid',
          client_reference_id: ANN,
          metadata: { purpose: 'premium' },
          ...session,
        },
      },
    },
    null,
    2,
  )
}

const sign = (payload: string, secret = SECRET) =>
  stripe.webhooks.generateTestHeaderStringAsync({ payload, secret })

function post(body: string, signature?: string) {
  return webhook(
    new Request(`${SITE}/api/stripe-webhook`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(signature ? { 'stripe-signature': signature } : {}),
      },
      body,
    }),
  )
}

async function premium(id: string) {
  const [row] = await db
    .select({ isPremium: users.isPremium })
    .from(users)
    .where(eq(users.id, id))
  return row?.isPremium
}

test('is served at /api/stripe-webhook', () => {
  expect(config.path).toBe('/api/stripe-webhook')
})

describe('invalid signature: 400, and nobody becomes Premium', () => {
  test('no Stripe-Signature header at all', async () => {
    const res = await post(eventJson())
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Missing Stripe signature.' })
    expect(await premium(ANN)).toBe(false)
  })

  test('a made-up signature', async () => {
    const res = await post(eventJson(), `t=${Date.now()},v1=deadbeef`)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid Stripe signature.' })
    expect(await premium(ANN)).toBe(false)
  })

  test('signed with a different secret (someone else’s Stripe account)', async () => {
    const body = eventJson()
    const res = await post(body, await sign(body, 'whsec_attacker_secret'))
    expect(res.status).toBe(400)
    expect(await premium(ANN)).toBe(false)
  })

  test('a real signature, but the body was changed to upgrade someone else', async () => {
    const signature = await sign(eventJson())
    const forged = eventJson({ session: { client_reference_id: BEN } })
    const res = await post(forged, signature)
    expect(res.status).toBe(400)
    expect(await premium(ANN)).toBe(false)
    expect(await premium(BEN)).toBe(false)
  })

  test('the RAW body matters: the same JSON re-formatted fails', async () => {
    const body = eventJson()
    const signature = await sign(body)
    const reformatted = JSON.stringify(JSON.parse(body)) // same data, no spaces
    expect((await post(reformatted, signature)).status).toBe(400)
    expect((await post(body, signature)).status).toBe(200) // exact bytes pass
  })

  test('nothing is stored for a rejected event', async () => {
    await post(eventJson(), 't=1,v1=bad')
    expect(await db.select().from(stripeEvents)).toEqual([])
  })
})

describe('a correctly signed checkout.session.completed', () => {
  test('success: 200 and that user (only) becomes Premium', async () => {
    const body = eventJson()
    const res = await post(body, await sign(body))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true })
    expect(await premium(ANN)).toBe(true)
    expect(await premium(BEN)).toBe(false)
  })

  test('handled only once: a repeated delivery changes nothing', async () => {
    const body = eventJson({ id: 'evt_test_repeat' })
    expect((await post(body, await sign(body))).status).toBe(200)

    // Prove the second delivery is skipped: undo the upgrade by hand,
    // then let Stripe "retry" the same event.
    await db.update(users).set({ isPremium: false }).where(eq(users.id, ANN))
    const again = await post(body, await sign(body))
    expect(again.status).toBe(200)
    expect(await again.json()).toEqual({ received: true, duplicate: true })
    expect(await premium(ANN)).toBe(false)

    const rows = await db.select().from(stripeEvents)
    expect(rows.map((r) => r.id)).toEqual(['evt_test_repeat'])
  })

  test('a different event for the same user is still processed', async () => {
    const first = eventJson({ id: 'evt_a' })
    const second = eventJson({ id: 'evt_b' })
    await post(first, await sign(first))
    await post(second, await sign(second))
    expect((await db.select().from(stripeEvents)).length).toBe(2)
  })
})

describe('signed events we do not act on', () => {
  test.each([
    ['another event type', { type: 'payment_intent.succeeded' }],
    ['an unpaid session', { session: { payment_status: 'unpaid' } }],
    ['a session with no user', { session: { client_reference_id: null } }],
    [
      'a session whose user is not a uuid',
      { session: { client_reference_id: "x' OR 1=1 --" } },
    ],
    [
      'another paid checkout in the account (no Premium metadata)',
      { session: { metadata: {} } },
    ],
    [
      'a checkout with a different purpose',
      { session: { metadata: { purpose: 'donation' } } },
    ],
    [
      'a subscription instead of a payment',
      { session: { mode: 'subscription' } },
    ],
  ])('%s: 200, ignored, nobody upgraded', async (_label, options) => {
    const body = eventJson(options)
    const res = await post(body, await sign(body))
    expect(res.status).toBe(200)
    expect(await res.json()).toHaveProperty('ignored')
    expect(await premium(ANN)).toBe(false)
    expect(await db.select().from(stripeEvents)).toEqual([])
  })

  test('a live-mode event is refused (sandbox only)', async () => {
    const body = eventJson({ livemode: true })
    const res = await post(body, await sign(body))
    expect(res.status).toBe(400)
    expect(await premium(ANN)).toBe(false)
  })
})

describe('settings', () => {
  test('a live secret key: 500, nothing processed, the value never logged', async () => {
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_live_must_never_be_used')
    const body = eventJson()
    const res = await post(body, await sign(body))
    expect(res.status).toBe(500)
    expect(await premium(ANN)).toBe(false)
    const logged = errorLog.mock.calls.flat().join(' ')
    expect(logged).toContain('STRIPE_SECRET_KEY must be a Stripe TEST key')
    expect(logged).not.toContain('sk_live_must_never_be_used')
  })

  test('a missing webhook secret: 500, nothing processed', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '')
    const body = eventJson()
    expect((await post(body, await sign(body))).status).toBe(500)
    expect(await premium(ANN)).toBe(false)
  })

  test('GET is not allowed (405)', async () => {
    const res = await webhook(new Request(`${SITE}/api/stripe-webhook`))
    expect(res.status).toBe(405)
  })
})

describe('production has no payments (Stripe is a dev/staging sandbox)', () => {
  test('APP_ENV=production: 404 even for a correctly signed event, nobody upgraded', async () => {
    vi.stubEnv('APP_ENV', 'production')
    const body = eventJson()
    const res = await post(body, await sign(body))
    expect(res.status).toBe(404)
    expect(await premium(ANN)).toBe(false)
    expect(await db.select().from(stripeEvents)).toEqual([])
  })

  test('production needs no Stripe settings: 404, nothing logged', async () => {
    vi.stubEnv('APP_ENV', 'production')
    vi.stubEnv('STRIPE_SECRET_KEY', '')
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '')
    expect((await post('{}')).status).toBe(404)
    expect(errorLog).not.toHaveBeenCalled()
  })
})
