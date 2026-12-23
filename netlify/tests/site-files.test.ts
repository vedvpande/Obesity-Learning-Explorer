// @vitest-environment node
// Files that search engines and AI tools read (found missing by Lighthouse).
// Without them the single-page-app rule answers with index.html, which those
// tools read as a broken file.
import { existsSync, readFileSync } from 'node:fs'

const read = (path: string) => readFileSync(path, 'utf8')

test('index.html has a meta description', () => {
  const match = read('index.html').match(
    /<meta\s+name="description"\s+content="([^"]+)"/,
  )
  const description = match?.[1] ?? ''
  expect(description.length).toBeGreaterThan(50)
  expect(description.length).toBeLessThanOrEqual(160)
})

test('robots.txt is a real robots file that keeps crawlers out of /api/', () => {
  const robots = read('public/robots.txt')
  expect(robots).not.toContain('<')
  expect(robots).toMatch(/^User-agent: \*$/m)
  expect(robots).toMatch(/^Disallow: \/api\/$/m)
})

test('llms.txt is Markdown with one H1 title and links to the pages', () => {
  const llms = read('public/llms.txt')
  expect(llms.match(/^# .+$/gm)).toHaveLength(1)
  for (const page of ['/explore', '/rankings', '/learn', '/about']) {
    expect(llms).toContain(`https://obesity-explorer-ved.netlify.app${page})`)
  }
})

test('/.well-known/ answers a real 404 page, before the app fallback', () => {
  const toml = read('netlify.toml')
  const wellKnown = toml.indexOf('from = "/.well-known/*"')
  const spa = toml.indexOf('from = "/*"')
  expect(wellKnown).toBeGreaterThan(-1)
  expect(wellKnown).toBeLessThan(spa) // Netlify uses the first rule that matches
  expect(toml.slice(wellKnown, spa)).toMatch(
    /to = "\/404\.html"\s+status = 404/,
  )
  expect(existsSync('public/404.html')).toBe(true)
})
