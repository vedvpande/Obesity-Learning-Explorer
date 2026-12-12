import { isValidRate } from './rates.ts'

test.each([0, 0.1, 26.99364, 100])('%s is a valid rate', (value) => {
  expect(isValidRate(value)).toBe(true)
})

test.each([
  Number.NaN,
  -0.1,
  -5,
  100.1,
  150,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  undefined,
  null,
])('%s is not a valid rate', (value) => {
  expect(isValidRate(value)).toBe(false)
})
