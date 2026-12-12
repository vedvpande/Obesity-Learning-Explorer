import type { Country, RateRow } from '../api/types.ts'

export function latestRate(rates: RateRow[], countryCode: string) {
  return rates
    .filter((row) => row.countryCode === countryCode)
    .reduce<RateRow | undefined>(
      (latest, row) => (!latest || row.year > latest.year ? row : latest),
      undefined,
    )
}

// Citations show one decimal place, e.g. 26.99364 -> "27.0". Rounds the
// number first (half up), because toFixed alone turns 26.95 into "26.9".
// Only the text is rounded: saved facts keep the full value.
export function formatCitationRate(value: number) {
  return (Math.round(value * 10) / 10).toFixed(1)
}

// Used for both the on-screen fact and the copied text so they never differ.
export function buildFactSentence(country: Country, row: RateRow) {
  return `In ${row.year}, ${formatCitationRate(row.ratePercent)}% of adults (18+) in ${country.name} had obesity. Source: ${row.source}.`
}

type Citable = {
  countryName: string
  year: number
  ratePercent: number
  source: string
}

// One line per fact for "Copy all citations": country, year, rate, source.
export function buildCitation(fact: Citable) {
  return `${fact.countryName}, ${fact.year}: ${formatCitationRate(fact.ratePercent)}% of adults (18+) had obesity. Source: ${fact.source}.`
}

export function buildCitationList(facts: Citable[]) {
  return facts.map(buildCitation).join('\n')
}
