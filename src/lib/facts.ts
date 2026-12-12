import type { Country, RateRow } from '../api/types.ts'
import { OWID_SOURCE } from '../db/seedData.ts'

export function latestRate(rates: RateRow[], countryCode: string) {
  return rates
    .filter((row) => row.countryCode === countryCode)
    .reduce<RateRow | undefined>(
      (latest, row) => (!latest || row.year > latest.year ? row : latest),
      undefined,
    )
}

// Used for both the on-screen fact and the copied text so they never differ.
export function buildFactSentence(country: Country, row: RateRow) {
  return `In ${row.year}, ${row.ratePercent}% of adults (18+) in ${country.name} had obesity. Source: ${row.source}.`
}

type Citable = {
  countryName: string
  year: number
  ratePercent: number
  source: string
}

// One line per fact for "Copy all citations": country, year, rate, source.
export function buildCitation(fact: Citable) {
  return `${fact.countryName}, ${fact.year}: ${fact.ratePercent}% of adults (18+) had obesity. Source: ${fact.source}.`
}

export function buildCitationList(facts: Citable[]) {
  return facts.map(buildCitation).join('\n')
}

// A real example (United Kingdom, 2022, from data/obesity_countries.csv),
// used on Learn and the sign-in page to show what a citation looks like.
export const EXAMPLE_COUNTRY: Country = { code: 'GBR', name: 'United Kingdom' }
export const EXAMPLE_ROW: RateRow = {
  countryCode: 'GBR',
  year: 2022,
  ratePercent: 26.99364,
  source: OWID_SOURCE,
}
