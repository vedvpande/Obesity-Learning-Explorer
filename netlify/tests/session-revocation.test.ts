// @vitest-environment node
// Signing out cancels the session on the server, not only in the browser.
// Runs on a REAL Postgres database (PGlite) with the real migrations, the
// real sign-in, sign-out, requireUser and signed cookies. Only Google and
// Turnstile are stand-ins.
import { PGlite } from '@electric-sql/pglite'
import { eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { SignJWT } from 'jose'
import { users } from '../../src/db/schema.ts'
import signIn from '../functions/auth-google.ts'
import logout from '../functions/auth-logout.ts'
import me from '../functions/auth-me.ts'
import savedFacts from '../functions/saved-facts.ts'
import { getDb } from '../lib/db.ts'
import { verifyGoogleIdToken } from '../lib/google.ts'
import { createSessionToken } from '../lib/session.ts'
import { verifyTurnstile } from '../lib/turnstile.ts'

vi.mock('../lib/db.ts', () => ({ getDb: vi.fn() }))
vi.mock('../lib/turnstile.ts', () => ({ verifyTurnstile: vi.fn() }))
vi.mock('../lib/google.ts', () => ({ verifyGoogleIdToken: vi.fn() }))

const SITE = 'https://dev--site.netlify.app'
const SECRET = 'test-secret-that-is-long-enough-1234567890'
const ANN = '11111111-1111-4111-8111-111111111111'
const BEN = '22222222-2222-4222-8222-222222222222'

let client: PGlite
let db: ReturnType<typeof drizzle>

beforeEach(async () => {
  vi.stubEnv('SESSION_SECRET', SECRET)
  vi.stubEnv('APP_URL', SITE)
  vi.stubEnv('APP_ENV', 'development')
  client = new PGlite()
  db = drizzle(client)
  await migrate(db, { migrationsFolder: 'drizzle' })
  await db.insert(users).values([
    { id: ANN, googleSub: 'google-ann', email: 'ann@example.com', name: 'Ann' },
    { id: BEN, googleSub: 'google-ben', email: 'ben@example.com', name: 'Ben' },
  ])
  vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>)
}, 30_000)
afterEach(async () => {
  vi.unstubAllEnvs()
  vi.mocked(verifyTurnstile).mockReset()
  vi.mocked(verifyGoogleIdToken).mockReset()
  await client.close()
})

const cookieFor = async (userId: string, version?: number) =>
  `session=${await createSessionToken(userId, version)}`

const listFacts = (cookie: string) =>
  savedFacts(new Request(`${SITE}/api/saved-facts`, { headers: { cookie } }))

const signOut = (cookie?: string) =>
  logout(
    new Request(`${SITE}/api/auth/logout`, {
      method: 'POST',
      headers: {
        origin: SITE,
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
      },
    }),
  )

async function versionOf(userId: string) {
  const [row] = await db
    .select({ v: users.sessionVersion })
    .from(users)
    .where(eq(users.id, userId))
  return row?.v
}

test('new users start at session version 0, and their session works', async () => {
  expect(await versionOf(ANN)).toBe(0)
  expect((await listFacts(await cookieFor(ANN))).status).toBe(200)
})

// A token as made before session versions existed (no "ver" in it).
async function cookieWithoutVersion(userId: string) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(new TextEncoder().encode(SECRET))
  return `session=${token}`
}

test('signing out cancels every copy of the session token', async () => {
  // Two different tokens for Ann: the browser's, and one copied elsewhere
  // (made separately, as on another device or by a thief).
  const browsers = await cookieFor(ANN)
  const otherToken = await new SignJWT({ ver: 0 })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(ANN)
    .setIssuedAt(Math.floor(Date.now() / 1000) - 60) // made a minute earlier
    .setExpirationTime('7d')
    .sign(new TextEncoder().encode(SECRET))
  const otherCopy = `session=${otherToken}`
  expect(otherCopy).not.toBe(browsers)
  expect((await listFacts(otherCopy)).status).toBe(200)

  const res = await signOut(browsers)
  expect(res.status).toBe(204)
  expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
  expect(await versionOf(ANN)).toBe(1)

  // Both are now refused.
  expect((await listFacts(browsers)).status).toBe(401)
  expect((await listFacts(otherCopy)).status).toBe(401)
  const who = await me(
    new Request(`${SITE}/api/auth/me`, { headers: { cookie: otherCopy } }),
  )
  expect(await who.json()).toBeNull()
})

test('a token from before this change works until the user signs out, then is refused', async () => {
  const old = await cookieWithoutVersion(ANN)
  expect((await listFacts(old)).status).toBe(200) // nobody signed out by the update
  await signOut(await cookieFor(ANN))
  expect((await listFacts(old)).status).toBe(401)
})

test('another website cannot sign anyone out (CSRF)', async () => {
  const res = await logout(
    new Request(`${SITE}/api/auth/logout`, {
      method: 'POST',
      headers: {
        origin: 'https://evil.example',
        'content-type': 'application/json',
        cookie: await cookieFor(ANN),
      },
    }),
  )
  expect(res.status).toBe(403)
  expect(res.headers.get('set-cookie')).toBeNull()
  expect(await versionOf(ANN)).toBe(0)
})

test('signing out one user does not affect anyone else', async () => {
  const bens = await cookieFor(BEN)
  await signOut(await cookieFor(ANN))
  expect(await versionOf(BEN)).toBe(0)
  expect((await listFacts(bens)).status).toBe(200)
})

test('signing in again gives a token for the new version, which works', async () => {
  await signOut(await cookieFor(ANN))
  vi.mocked(verifyTurnstile).mockResolvedValue(true)
  vi.mocked(verifyGoogleIdToken).mockResolvedValue({
    sub: 'google-ann',
    email: 'ann@example.com',
    name: 'Ann',
  })
  const res = await signIn(
    new Request(`${SITE}/api/auth/google`, {
      method: 'POST',
      headers: { origin: SITE, 'content-type': 'application/json' },
      body: JSON.stringify({
        credential: 'google-token',
        turnstileToken: 'ts',
      }),
    }),
  )
  expect(res.status).toBe(200)
  const fresh = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
  expect((await listFacts(fresh)).status).toBe(200)
})

test('an old, already-cancelled token cannot raise the version again', async () => {
  const old = await cookieFor(ANN)
  await signOut(old)
  const again = await signOut(old)
  expect(again.status).toBe(204)
  expect(await versionOf(ANN)).toBe(1)
})

test('signing out with no session just clears the cookie', async () => {
  const res = await signOut()
  expect(res.status).toBe(204)
  expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
  expect(await versionOf(ANN)).toBe(0)
  expect(await versionOf(BEN)).toBe(0)
})

test('if the database fails, the cookie is still cleared (500)', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await client.close()
  const res = await signOut(await cookieFor(ANN))
  expect(res.status).toBe(500)
  expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
  client = new PGlite() // so afterEach can close something
})
