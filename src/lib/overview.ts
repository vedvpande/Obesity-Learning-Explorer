import type { Country, RateRow } from '../api/types.ts'
import { buildRankingRows, type RankingRow } from './rankings.ts'

// A country with a value for both years (others are left out of the chart).
export type OverviewPoint = RankingRow & {
  rate1990: number
  rate2022: number
  change: number
}

export type Overview = {
  points: OverviewPoint[]
  median1990: number
  median2022: number
  rose: number
  fell: number
  // Top of the x-axis: the highest value rounded up to the next 10.
  scaleMax: number
}

export function median(values: number[]) {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const upper = sorted[mid] ?? 0
  return sorted.length % 2 ? upper : ((sorted[mid - 1] ?? upper) + upper) / 2
}

// Everything the home page says about the data is computed here from the
// real rows, so no number on the page is typed in by hand.
export function buildOverview(
  countries: Country[],
  rates: RateRow[],
): Overview {
  const points = buildRankingRows(countries, rates).filter(
    (r): r is OverviewPoint =>
      r.rate1990 !== undefined &&
      r.rate2022 !== undefined &&
      r.change !== undefined,
  )
  const highest = Math.max(
    0,
    ...points.map((p) => Math.max(p.rate1990, p.rate2022)),
  )
  return {
    points,
    median1990: median(points.map((p) => p.rate1990)),
    median2022: median(points.map((p) => p.rate2022)),
    rose: points.filter((p) => p.change > 0).length,
    fell: points.filter((p) => p.change < 0).length,
    scaleMax: Math.max(10, Math.ceil(highest / 10) * 10),
  }
}

// Largest increases first (ties broken by name).
export function biggestRises(points: OverviewPoint[], count: number) {
  return [...points]
    .sort((a, b) => b.change - a.change || a.name.localeCompare(b.name))
    .slice(0, count)
}
