// A usable obesity rate is a real number from 0 to 100 (it is a share of
// adults). Anything else (NaN, Infinity, negative, over 100) means the
// data is wrong, so the site shows "No data" instead of a misleading number.
export const NO_DATA = 'No data'

export function isValidRate(value: number | null | undefined): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  )
}
