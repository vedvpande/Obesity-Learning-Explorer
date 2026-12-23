import type { CountrySeries } from '../api/types.ts'
import { formatCitationRate } from './facts.ts'
import { END_YEAR, START_YEAR } from './rankings.ts'
import { isValidRate, NO_DATA } from './rates.ts'

// Every year the chart and table cover: 1990, 1991, ... 2022 (33 years).
export const YEARS = Array.from(
  { length: END_YEAR - START_YEAR + 1 },
  (_, i) => START_YEAR + i,
)

// Labelled years on the x-axis: few enough to fit at 360px wide.
export const X_TICKS = [1990, 2000, 2010, END_YEAR]

// One line on the chart. `values` holds only usable rates (see isValidRate),
// so an impossible value leaves a gap instead of a misleading point.
export type TrendSeries = {
  code: string
  name: string
  source: string | null
  values: Map<number, number>
}

export function toTrendSeries(data: CountrySeries): TrendSeries {
  const values = new Map<number, number>()
  for (const { year, ratePercent } of data.rates) {
    if (year >= START_YEAR && year <= END_YEAR && isValidRate(ratePercent)) {
      values.set(year, ratePercent)
    }
  }
  return {
    code: data.country.code,
    name: data.country.name,
    source: data.rates[0]?.source ?? null,
    values,
  }
}

// The same rounding as citations, so chart, table and copied fact agree.
export function formatTrendRate(value: number | undefined) {
  return value === undefined ? NO_DATA : formatCitationRate(value)
}

// "From 1990 to 2022, the rate in France rose from 8.9% to 17.2%."
// Uses the first and last years that have data, and compares the rounded
// values the reader sees, so "rose from 8.9% to 8.9%" can never appear.
export function trendSentence(series: TrendSeries) {
  const years = [...series.values.keys()].sort((a, b) => a - b)
  const first = years[0]
  const last = years.at(-1)
  if (first === undefined || last === undefined || first === last) {
    return `There isn't enough data to show a trend for ${series.name}.`
  }
  const from = formatTrendRate(series.values.get(first))
  const to = formatTrendRate(series.values.get(last))
  const lead = `From ${first} to ${last}, the rate in ${series.name}`
  if (from === to) return `${lead} stayed at ${from}%.`
  const verb = Number(to) > Number(from) ? 'rose' : 'fell'
  return `${lead} ${verb} from ${from}% to ${to}%.`
}

// Top of the y-axis: the highest value rounded up to the next 10 (at least
// 10). The axis always starts at 0, so lines are never exaggerated.
export function axisMax(series: TrendSeries[]) {
  let max = 0
  for (const s of series)
    for (const v of s.values.values()) max = Math.max(max, v)
  return Math.max(10, Math.ceil(max / 10) * 10)
}

// Gridlines every 10 points, or every 5 on a short axis.
export function yTicks(max: number) {
  const step = max <= 20 ? 5 : 10
  return Array.from({ length: max / step + 1 }, (_, i) => i * step)
}

// One row per year, one value per series (undefined = no data).
export function tableRows(series: TrendSeries[]) {
  return YEARS.map((year) => ({
    year,
    values: series.map((s) => s.values.get(year)),
  }))
}

// Runs of consecutive years with data, so a gap breaks the line.
export function segments(series: TrendSeries) {
  const runs: [number, number][][] = []
  let run: [number, number][] = []
  for (const year of YEARS) {
    const v = series.values.get(year)
    if (v === undefined) {
      if (run.length) runs.push(run)
      run = []
    } else {
      run.push([year, v])
    }
  }
  if (run.length) runs.push(run)
  return runs
}
