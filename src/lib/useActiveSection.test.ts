import { pickActiveSection } from './useActiveSection.ts'

const at = (...tops: number[]) =>
  tops.map((top, i) => ({ id: `s${i + 1}`, top }))

test('before any heading reaches the line, the first section is current', () => {
  expect(pickActiveSection(at(300, 900, 1500), 120, false)).toBe('s1')
})

test('the last heading that reached the line is current', () => {
  expect(pickActiveSection(at(-400, 100, 700), 120, false)).toBe('s2')
  expect(pickActiveSection(at(-900, -300, 120), 120, false)).toBe('s3')
})

test('at the bottom of the page, the last section is current', () => {
  expect(pickActiveSection(at(-900, -300, 400), 120, true)).toBe('s3')
})

test('no sections, no current section', () => {
  expect(pickActiveSection([], 120, false)).toBeNull()
})
