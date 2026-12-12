import type { Country, RateRow } from '../api/types.ts'
import { buildCitationList, buildFactSentence, latestRate } from './facts.ts'

const uk: Country = { code: 'GBR', name: 'United Kingdom' }

function row(overrides: Partial<RateRow> = {}): RateRow {
  return {
    countryCode: 'GBR',
    year: 2022,
    ratePercent: 26.9,
    source: 'Test source',
    ...overrides,
  }
}

describe('latestRate', () => {
  test('returns undefined when there are no rows at all', () => {
    expect(latestRate([], 'GBR')).toBeUndefined()
  })

  test('returns undefined when no row matches the country code', () => {
    expect(latestRate([row({ countryCode: 'FRA' })], 'GBR')).toBeUndefined()
  })

  test('returns undefined for an empty country code', () => {
    expect(latestRate([row()], '')).toBeUndefined()
  })

  test('matches country codes case-sensitively (gbr does not match GBR)', () => {
    expect(latestRate([row()], 'gbr')).toBeUndefined()
  })

  test('picks the highest year even when rows are out of order', () => {
    const rows = [
      row({ year: 2010, ratePercent: 20 }),
      row({ year: 2022, ratePercent: 26.9 }),
      row({ year: 1990, ratePercent: 13.4 }),
      row({ year: 2016, ratePercent: 24 }),
    ]
    expect(latestRate(rows, 'GBR')).toEqual(
      row({ year: 2022, ratePercent: 26.9 }),
    )
  })

  test('ignores later years that belong to other countries', () => {
    const rows = [
      row({ year: 2022, ratePercent: 26.9 }),
      row({ countryCode: 'FRA', year: 2030, ratePercent: 99 }),
    ]
    expect(latestRate(rows, 'GBR')?.ratePercent).toBe(26.9)
  })

  test('with duplicate latest years, keeps the first row it saw', () => {
    const rows = [
      row({ year: 2022, ratePercent: 26.9, source: 'first' }),
      row({ year: 2022, ratePercent: 30, source: 'second' }),
    ]
    expect(latestRate(rows, 'GBR')?.source).toBe('first')
  })

  test('a row with a NaN year never wins over a real year', () => {
    const rows = [
      row({ year: 2022 }),
      row({ year: Number.NaN, ratePercent: 1 }),
    ]
    expect(latestRate(rows, 'GBR')?.year).toBe(2022)
  })

  test('a NaN year listed first is kept, because NaN comparisons are always false', () => {
    // Current behaviour: the first row seeds the reduce and nothing is "> NaN".
    const rows = [
      row({ year: Number.NaN, ratePercent: 1 }),
      row({ year: 2022 }),
    ]
    expect(latestRate(rows, 'GBR')?.year).toBeNaN()
  })
})

describe('buildFactSentence', () => {
  test('builds the exact acceptance-criteria sentence', () => {
    expect(buildFactSentence(uk, row())).toBe(
      'In 2022, 26.9% of adults (18+) in United Kingdom had obesity. Source: Test source.',
    )
  })

  test('rounds the real data to one decimal (26.99364 -> 27.0)', () => {
    expect(buildFactSentence(uk, row({ ratePercent: 26.99364 }))).toContain(
      'In 2022, 27.0% of adults',
    )
  })

  test('rounds halves up, even where toFixed would not (26.95 -> 27.0)', () => {
    expect(buildFactSentence(uk, row({ ratePercent: 26.95 }))).toContain(
      '27.0% of adults',
    )
    expect(buildFactSentence(uk, row({ ratePercent: 26.94 }))).toContain(
      '26.9% of adults',
    )
  })

  test('always shows one decimal, so numbers line up (27 -> 27.0)', () => {
    expect(buildFactSentence(uk, row({ ratePercent: 27 }))).toContain(
      'In 2022, 27.0% of adults',
    )
  })

  test('shows 0 as "0.0%"', () => {
    expect(buildFactSentence(uk, row({ ratePercent: 0 }))).toContain(
      'In 2022, 0.0% of adults',
    )
  })

  test('floating point noise disappears (0.1 + 0.2 -> 0.3)', () => {
    expect(buildFactSentence(uk, row({ ratePercent: 0.1 + 0.2 }))).toContain(
      'In 2022, 0.3% of adults',
    )
  })

  // A share of adults must be 0-100. Anything else is bad data, so there
  // is nothing to cite: the sentence says "No data" with no number or %.
  test.each([
    ['NaN', Number.NaN],
    ['negative', -5],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['over 100', 150],
  ])('%s rate shows "No data"', (_label, ratePercent) => {
    expect(buildFactSentence(uk, row({ ratePercent }))).toBe(
      'United Kingdom, 2022: No data.',
    )
  })

  test('0 and 100 are still valid rates', () => {
    expect(buildFactSentence(uk, row({ ratePercent: 100 }))).toContain(
      'In 2022, 100.0% of adults',
    )
  })

  test('includes a very long country name and source in full', () => {
    const name = 'Republic of '.repeat(50) + 'Longland'
    const source = 'S'.repeat(2000)
    const sentence = buildFactSentence(
      { code: 'LNG', name },
      row({ countryCode: 'LNG', source }),
    )
    expect(sentence).toBe(
      `In 2022, 26.9% of adults (18+) in ${name} had obesity. Source: ${source}.`,
    )
  })

  test('a source that already ends in a full stop gets a second one (current behaviour)', () => {
    expect(buildFactSentence(uk, row({ source: 'WHO.' }))).toMatch(
      /Source: WHO\.\.$/,
    )
  })
})

describe('buildCitationList', () => {
  test('one citation per line with country, year, rate and source', () => {
    expect(
      buildCitationList([
        { countryName: 'France', year: 2022, ratePercent: 17.2, source: 'S1' },
        { countryName: 'Japan', year: 1990, ratePercent: 2.1, source: 'S2' },
      ]),
    ).toBe(
      'France, 2022: 17.2% of adults (18+) had obesity. Source: S1.\n' +
        'Japan, 1990: 2.1% of adults (18+) had obesity. Source: S2.',
    )
  })

  test('My Report shows "No data" for an impossible rate', () => {
    expect(
      buildCitationList([
        { countryName: 'France', year: 2022, ratePercent: -1, source: 'S1' },
        { countryName: 'Japan', year: 1990, ratePercent: 2.1, source: 'S2' },
      ]),
    ).toBe(
      'France, 2022: No data.\n' +
        'Japan, 1990: 2.1% of adults (18+) had obesity. Source: S2.',
    )
  })

  test('My Report citations are rounded the same way', () => {
    expect(
      buildCitationList([
        {
          countryName: 'United Kingdom',
          year: 2022,
          ratePercent: 26.99364,
          source: 'S',
        },
      ]),
    ).toBe(
      'United Kingdom, 2022: 27.0% of adults (18+) had obesity. Source: S.',
    )
  })

  test('an empty list gives an empty string', () => {
    expect(buildCitationList([])).toBe('')
  })
})
