import type { Country, RateRow } from '../api/types.ts'
import { OWID_SOURCE } from '../db/seedData.ts'
import { isValidRate, NO_DATA } from './rates.ts'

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
// An impossible rate (see isValidRate) gives "No data".
export function formatCitationRate(value: number) {
  if (!isValidRate(value)) return NO_DATA
  return (Math.round(value * 10) / 10).toFixed(1)
}

// Used for both the on-screen fact and the copied text so they never differ.
// With an impossible rate there is nothing to cite: "<Country>, <year>: No data."
export function buildFactSentence(country: Country, row: RateRow) {
  if (!isValidRate(row.ratePercent))
    return `${country.name}, ${row.year}: ${NO_DATA}.`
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
  if (!isValidRate(fact.ratePercent))
    return `${fact.countryName}, ${fact.year}: ${NO_DATA}.`
  return `${fact.countryName}, ${fact.year}: ${formatCitationRate(fact.ratePercent)}% of adults (18+) had obesity. Source: ${fact.source}.`
}

export function buildCitationList(facts: Citable[]) {
  return facts.map(buildCitation).join('\n')
}

// A real example (United States, 2022, from data/obesity_countries.csv),
// used on the home page, Learn and the sign-in page to show what a citation
// looks like. It is also the country the home page chart highlights first.
export const EXAMPLE_COUNTRY: Country = { code: 'USA', name: 'United States' }
export const EXAMPLE_ROW: RateRow = {
  countryCode: 'USA',
  year: 2022,
  ratePercent: 40.434776,
  source: OWID_SOURCE,
}
