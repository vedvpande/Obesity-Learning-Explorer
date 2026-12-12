import { countries, rates } from '../mocks/countries.ts'
import { biggestRises, buildOverview, median } from './overview.ts'

test('median of odd, even and empty lists', () => {
  expect(median([3, 1, 2])).toBe(2)
  expect(median([4, 1, 3, 2])).toBe(2.5)
  expect(median([])).toBe(0)
})

test('overview is computed from the data, not typed in', () => {
  const o = buildOverview(countries, rates)
  expect(o.points).toHaveLength(8)
  // 1990 sorted: 1.2 2.1 2.9 7.6 | 8.9 11.8 13.4 19.5
  expect(o.median1990).toBeCloseTo(8.25)
  // 2022 sorted: 4.9 7.4 9.8 17.2 | 26.9 28.1 32.3 41.6
  expect(o.median2022).toBeCloseTo(22.05)
  expect(o.rose).toBe(8)
  expect(o.fell).toBe(0)
  // Highest value 41.6 -> axis to 50.
  expect(o.scaleMax).toBe(50)
})

test('countries missing a year are left out of the chart', () => {
  const o = buildOverview(
    [...countries, { code: 'ZZZ', name: 'Nowhere' }],
    [
      ...rates,
      { countryCode: 'ZZZ', year: 2022, ratePercent: 99, source: 'x' },
    ],
  )
  expect(o.points.map((p) => p.code)).not.toContain('ZZZ')
  expect(o.scaleMax).toBe(50)
})

test('a country that fell is counted as fell', () => {
  const o = buildOverview(
    [{ code: 'AAA', name: 'A' }],
    [
      { countryCode: 'AAA', year: 1990, ratePercent: 10, source: 's' },
      { countryCode: 'AAA', year: 2022, ratePercent: 8, source: 's' },
    ],
  )
  expect(o.rose).toBe(0)
  expect(o.fell).toBe(1)
  expect(o.scaleMax).toBe(10)
})

test('biggest rises: largest change first, ties by name', () => {
  const { points } = buildOverview(countries, rates)
  expect(biggestRises(points, 5).map((p) => p.name)).toEqual([
    'United States', // +22.1
    'Australia', // +20.5
    'Brazil', // +20.5
    'United Kingdom', // +13.5
    'France', // +8.3
  ])
})
