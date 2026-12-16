import type { CountrySeries } from '../api/types.ts'
import {
  axisMax,
  formatTrendRate,
  segments,
  tableRows,
  toTrendSeries,
  trendSentence,
  YEARS,
  yTicks,
  type TrendSeries,
} from './trend.ts'

function series(name: string, entries: [number, number][]): TrendSeries {
  return { code: 'TST', name, source: 'Test', values: new Map(entries) }
}

test('YEARS covers 1990 to 2022: 33 years in order', () => {
  expect(YEARS).toHaveLength(33)
  expect(YEARS[0]).toBe(1990)
  expect(YEARS.at(-1)).toBe(2022)
})

describe('toTrendSeries', () => {
  const data: CountrySeries = {
    country: { code: 'GBR', name: 'United Kingdom' },
    rates: [
      { year: 1989, ratePercent: 12, source: 'S' },
      { year: 1990, ratePercent: 13.4, source: 'S' },
      { year: 1991, ratePercent: Number.NaN, source: 'S' },
      { year: 1992, ratePercent: -1, source: 'S' },
      { year: 1993, ratePercent: 101, source: 'S' },
      { year: 2022, ratePercent: 26.9, source: 'S' },
    ],
  }

  test('keeps the name, code and source', () => {
    const s = toTrendSeries(data)
    expect(s).toMatchObject({
      code: 'GBR',
      name: 'United Kingdom',
      source: 'S',
    })
  })

  test('drops impossible rates and years outside 1990-2022', () => {
    expect([...toTrendSeries(data).values]).toEqual([
      [1990, 13.4],
      [2022, 26.9],
    ])
  })

  test('a series with no rows has no source', () => {
    expect(toTrendSeries({ ...data, rates: [] }).source).toBeNull()
  })
})

describe('trendSentence', () => {
  test('says "rose" when the rate went up', () => {
    expect(
      trendSentence(
        series('France', [
          [1990, 8.9],
          [2022, 17.2],
        ]),
      ),
    ).toBe('From 1990 to 2022, the rate in France rose from 8.9% to 17.2%.')
  })

  test('says "fell" when the rate went down', () => {
    expect(
      trendSentence(
        series('Testland', [
          [1990, 20],
          [2022, 15.55],
        ]),
      ),
    ).toBe('From 1990 to 2022, the rate in Testland fell from 20.0% to 15.6%.')
  })

  test('says "stayed at" when the rounded values are equal', () => {
    expect(
      trendSentence(
        series('Flatland', [
          [1990, 9.94],
          [2022, 9.86],
        ]),
      ),
    ).toBe('From 1990 to 2022, the rate in Flatland stayed at 9.9%.')
  })

  test('uses the first and last years that have data', () => {
    expect(
      trendSentence(
        series('Gapland', [
          [1995, 5],
          [2000, 6],
          [2019, 7],
        ]),
      ),
    ).toBe('From 1995 to 2019, the rate in Gapland rose from 5.0% to 7.0%.')
  })

  test.each([
    ['no years', []],
    ['one year', [[2000, 5]]],
  ] as [string, [number, number][]][])(
    'with %s says there is not enough data',
    (_, entries) => {
      expect(trendSentence(series('Emptyland', entries))).toBe(
        "There isn't enough data to show a trend for Emptyland.",
      )
    },
  )
})

describe('axis', () => {
  test.each([
    [[], 10],
    [[4.9], 10],
    [[10], 10],
    [[17.2], 20],
    [[41.6, 8.9], 50],
  ])('values %j give a top of %i', (values, expected) => {
    expect(
      axisMax([
        series(
          'A',
          values.map((v, i) => [1990 + i, v]),
        ),
      ]),
    ).toBe(expected)
  })

  test('the top covers both countries when comparing', () => {
    expect(axisMax([series('A', [[1990, 5]]), series('B', [[1990, 33]])])).toBe(
      40,
    )
  })

  test('ticks start at 0: every 5 on a short axis, every 10 otherwise', () => {
    expect(yTicks(10)).toEqual([0, 5, 10])
    expect(yTicks(20)).toEqual([0, 5, 10, 15, 20])
    expect(yTicks(50)).toEqual([0, 10, 20, 30, 40, 50])
  })
})

test('formatTrendRate rounds like citations and shows "No data" for gaps', () => {
  expect(formatTrendRate(26.95)).toBe('27.0')
  expect(formatTrendRate(26.99364)).toBe('27.0')
  expect(formatTrendRate(undefined)).toBe('No data')
})

test('tableRows has one row per year, with a value per country', () => {
  const rows = tableRows([
    series('A', [
      [1990, 1],
      [2022, 2],
    ]),
    series('B', [[1990, 3]]),
  ])
  expect(rows).toHaveLength(33)
  expect(rows[0]).toEqual({ year: 1990, values: [1, 3] })
  expect(rows[1]).toEqual({ year: 1991, values: [undefined, undefined] })
  expect(rows.at(-1)).toEqual({ year: 2022, values: [2, undefined] })
})

test('segments break the line where a year has no data', () => {
  const s = series('A', [
    [1990, 1],
    [1991, 2],
    [1993, 4],
    [1994, 5],
    [2022, 9],
  ])
  expect(segments(s)).toEqual([
    [
      [1990, 1],
      [1991, 2],
    ],
    [
      [1993, 4],
      [1994, 5],
    ],
    [[2022, 9]],
  ])
})
