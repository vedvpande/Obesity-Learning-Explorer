// @vitest-environment node
// The four kinds of tests for the PUBLIC data routes, on a real Postgres
// database (PGlite) with the real migration:
//   1. Success          → 200 and the right data
//   2. Invalid input    → 400 with a safe message   (also in routes.test.ts)
//   3. Not logged in    → these routes are public reference data, so a
//                         visitor with no cookie gets the same 200 answer
//   4. Someone else's   → no user data ever appears in these answers, even
//      data              when users and saved facts exist in the database
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import {
  countries as countriesTable,
  obesityRates,
  savedFacts,
  users,
} from '../../src/db/schema.ts'
import countries from '../functions/countries.ts'
import rankings from '../functions/rankings.ts'
import rates from '../functions/rates.ts'
import { getDb } from '../lib/db.ts'

vi.mock('../lib/db.ts', () => ({ getDb: vi.fn() }))

const SITE = 'https://dev--site.netlify.app'
const ANN = '11111111-1111-4111-8111-111111111111'
let client: PGlite

beforeAll(async () => {
  client = new PGlite()
  const db = drizzle(client)
  await migrate(db, { migrationsFolder: 'drizzle' })
  await db.insert(countriesTable).values([
    { code: 'GBR', name: 'United Kingdom' },
    { code: 'FRA', name: 'France' },
    { code: 'ATA', name: 'Antarctica' }, // a country with no rates yet
  ])
  await db.insert(obesityRates).values([
    { countryCode: 'GBR', year: 2022, ratePercent: 26.9, source: 'OWID' },
    { countryCode: 'GBR', year: 1990, ratePercent: 13.4, source: 'OWID' },
    { countryCode: 'GBR', year: 2000, ratePercent: 18.2, source: 'OWID' },
    { countryCode: 'FRA', year: 2022, ratePercent: 9.6, source: 'OWID' },
  ])
  // A private user and their saved fact, which must never leak out.
  await db.insert(users).values({
    id: ANN,
    googleSub: 'google-ann',
    email: 'ann@example.com',
    name: 'Ann',
  })
  await db.insert(savedFacts).values({
    userId: ANN,
    countryCode: 'GBR',
    year: 2022,
    ratePercent: 26.9,
    source: 'OWID',
    note: 'Ann private note',
  })
  vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>)
}, 30_000)

afterAll(async () => {
  await client.close()
})

// A visitor with NO cookie: every public route must still answer.
const get = (handler: (req: Request) => Promise<Response>, path: string) =>
  handler(new Request(`${SITE}${path}`))

describe('GET /api/countries', () => {
  test('success: 200, every country sorted by name', async () => {
    const res = await get(countries, '/api/countries')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([
      { code: 'ATA', name: 'Antarctica' },
      { code: 'FRA', name: 'France' },
      { code: 'GBR', name: 'United Kingdom' },
    ])
  })
})

describe('GET /api/rates', () => {
  test('success: 200, one country’s rates in year order', async () => {
    const res = await get(rates, '/api/rates?country=GBR')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      country: { code: 'GBR', name: 'United Kingdom' },
      rates: [
        { year: 1990, ratePercent: 13.4, source: 'OWID' },
        { year: 2000, ratePercent: 18.2, source: 'OWID' },
        { year: 2022, ratePercent: 26.9, source: 'OWID' },
      ],
    })
  })

  test('invalid input: 400 with a short, safe message', async () => {
    const res = await get(rates, "/api/rates?country=GBR'--")
    expect(res.status).toBe(400)
    const body = (await res.json()) as { error: string }
    expect(Object.keys(body)).toEqual(['error'])
    expect(body.error).not.toMatch(/sql|select|postgres|stack/i)
  })

  test('a well-formed code with no data: 404, not an empty 200', async () => {
    for (const code of ['ZZZ', 'ATA']) {
      const res = await get(rates, `/api/rates?country=${code}`)
      expect(res.status).toBe(404)
      expect(await res.json()).toEqual({ error: 'No data for that country' })
    }
  })
})

describe('GET /api/rankings', () => {
  test('success: 200, each country with its 1990 and 2022 rate', async () => {
    const res = await get(rankings, '/api/rankings')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      source: 'OWID',
      countries: [
        { code: 'ATA', name: 'Antarctica', rate1990: null, rate2022: null },
        { code: 'FRA', name: 'France', rate1990: null, rate2022: 9.6 },
        { code: 'GBR', name: 'United Kingdom', rate1990: 13.4, rate2022: 26.9 },
      ],
    })
  })
})

describe('public routes never reveal user data', () => {
  test.each([
    ['countries', countries, '/api/countries'],
    ['rates', rates, '/api/rates?country=GBR'],
    ['rankings', rankings, '/api/rankings'],
  ] as const)(
    '%s: works signed out, with no user details',
    async (_n, handler, path) => {
      const res = await get(handler, path)
      expect(res.status).toBe(200)
      expect(res.headers.get('set-cookie')).toBeNull()
      const text = await res.text()
      for (const secret of [
        ANN,
        'google-ann',
        'ann@example.com',
        'Ann private note',
      ]) {
        expect(text).not.toContain(secret)
      }
    },
  )
})
