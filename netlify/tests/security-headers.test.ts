// @vitest-environment node
// The security headers in netlify.toml, checked so they can't quietly
// disappear or fall out of step with index.html.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const toml = readFileSync('netlify.toml', 'utf8')
const html = readFileSync('index.html', 'utf8')

function header(name: string) {
  const match = toml.match(new RegExp(`^\\s*${name} = "(.*)"$`, 'm'))
  return match?.[1]
}

test.each([
  ['X-Frame-Options', 'DENY'],
  ['X-Content-Type-Options', 'nosniff'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  // allow-popups: the Google sign-in popup must still be able to report back.
  ['Cross-Origin-Opener-Policy', 'same-origin-allow-popups'],
])('%s is %s', (name, value) => {
  expect(header(name)).toBe(value)
})

test('HSTS is at least a year', () => {
  expect(header('Strict-Transport-Security')).toMatch(/max-age=31536000/)
})

describe('Content-Security-Policy (enforced)', () => {
  const csp = header('Content-Security-Policy') ?? ''

  test('is enforced, not just reported', () => {
    expect(header('Content-Security-Policy-Report-Only')).toBeUndefined()
    expect(csp).not.toBe('')
  })

  test('is set, with safe defaults', () => {
    for (const rule of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ]) {
      expect(csp).toContain(rule)
    }
  })

  test("scripts never allow 'unsafe-inline' or 'unsafe-eval'", () => {
    const scripts = csp
      .split(';')
      .find((d) => d.trim().startsWith('script-src'))
    expect(scripts).toBeDefined()
    expect(scripts).not.toContain('unsafe-inline')
    expect(scripts).not.toContain('unsafe-eval')
  })

  test('allows the inline theme script in index.html by its hash', () => {
    const inline = [
      ...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g),
    ].map((m) => m[1]!)
    expect(inline).toHaveLength(1)
    const hash = createHash('sha256').update(inline[0]!).digest('base64')
    expect(csp).toContain(`'sha256-${hash}'`)
  })

  test("allows only the theme script and Netlify's production badge as inline scripts", () => {
    const scripts = csp
      .split(';')
      .find((d) => d.trim().startsWith('script-src'))!
    expect(scripts.match(/'sha256-[A-Za-z0-9+/=]+'/g)).toHaveLength(2)
    // Netlify's badge script (see the comment in netlify.toml).
    expect(scripts).toContain(
      "'sha256-BkKP2XO6WOEc3kXOiLr2ZoY83hamalKjPY9xBcbXVuw='",
    )
  })

  test('forms may only go to our site, or Netlify for the badge', () => {
    expect(csp).toMatch(/form-action 'self' https:\/\/app\.netlify\.com;/)
  })

  test('allows the Google sign-in and Turnstile scripts and frames', () => {
    expect(csp).toContain('https://accounts.google.com/gsi/client')
    expect(csp).toMatch(/script-src[^;]*https:\/\/challenges\.cloudflare\.com/)
    expect(csp).toMatch(
      /frame-src[^;]*https:\/\/accounts\.google\.com[^;]*https:\/\/challenges\.cloudflare\.com/,
    )
  })
})
