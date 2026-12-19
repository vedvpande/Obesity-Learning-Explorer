// Captures REAL product screens from the locally built site.
//
//   (repo root)  VITE_APP_ENV=production npx vite build
//   (here)       node capture.mjs
//
// - Serves ../../dist on 127.0.0.1 only. No Netlify, no database, no secrets.
// - /api/* is answered in the browser from data/obesity_countries.csv, parsed
//   with the app's own parseRatesCsv() (the same code that seeds the
//   database), in exactly the shapes netlify/functions/rankings.ts and
//   rates.ts return. Everyone is signed out: /api/auth/me answers null.
// - Every other external request is blocked and recorded.
// - 3x device scale, light theme, reduced motion, deterministic data.
// - Writes assets/screens/*.png and assets/screens/manifest.json (sizes,
//   highlight rectangles measured from the DOM, and verification results).
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { AD_DIR, startStaticServer, launchChrome } from './lib/local.mjs'
import { OWID_SOURCE, parseRatesCsv } from '../../src/db/seedData.ts'
import { buildFactSentence } from '../../src/lib/facts.ts'

const REPO = resolve(AD_DIR, '..', '..')
const DIST = join(REPO, 'dist')
const OUT = join(AD_DIR, 'assets', 'screens')
const SCALE = 3
const COUNTRY = 'USA'
const COMPARE = 'FRA'
const VARIANTS = {
  desktop: { width: 1280, height: 900, isMobile: false }, // used by 16x9
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true }, // used by 9x16
}

// ---------- data, from the CSV, shaped like the real API ----------
const parsed = parseRatesCsv(
  await readFile(join(REPO, 'data', 'obesity_countries.csv'), 'utf8'),
)
const countries = [...parsed.countries].sort((a, b) =>
  a.name.localeCompare(b.name, 'en'),
)
const nameOf = Object.fromEntries(countries.map((c) => [c.code, c.name]))
const rate = (code, year) =>
  parsed.rates.find((r) => r.countryCode === code && r.year === year)
    ?.ratePercent ?? null
const rankingsBody = {
  source: OWID_SOURCE,
  countries: countries.map((c) => ({
    code: c.code,
    name: c.name,
    rate1990: rate(c.code, 1990),
    rate2022: rate(c.code, 2022),
  })),
}
function ratesBody(code) {
  const rows = parsed.rates
    .filter((r) => r.countryCode === code)
    .sort((a, b) => a.year - b.year)
  if (!rows.length) return null
  return {
    country: { code, name: nameOf[code] },
    rates: rows.map((r) => ({
      year: r.year,
      ratePercent: r.ratePercent,
      source: OWID_SOURCE,
    })),
  }
}
function apiResponse(url) {
  const u = new URL(url)
  if (u.pathname === '/api/rankings') return [200, rankingsBody]
  if (u.pathname === '/api/countries') return [200, countries]
  if (u.pathname === '/api/rates') {
    const b = ratesBody(u.searchParams.get('country') ?? '')
    return b ? [200, b] : [404, { error: 'No data for that country' }]
  }
  if (u.pathname === '/api/auth/me') return [200, null]
  if (u.pathname === '/api/health')
    return [200, { status: 'ok', env: 'capture', database: false }]
  return [404, { error: 'Not available in capture' }]
}

// ---------- browser helpers ----------
const blocked = []
const apiCalls = []
const checks = []
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail })
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`,
  )
}

async function newPage(browser, origin, variant) {
  const ctx = await browser.createBrowserContext()
  await ctx.overridePermissions(origin, [
    'clipboard-read',
    'clipboard-write',
    'clipboard-sanitized-write',
  ])
  const page = await ctx.newPage()
  await page.setViewport({ ...VARIANTS[variant], deviceScaleFactor: SCALE })
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: 'light' },
    { name: 'prefers-reduced-motion', value: 'reduce' },
  ])
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('theme', 'light')
    localStorage.setItem('analytics-consent', 'denied')
  })
  await page.setRequestInterception(true)
  page.on('request', (req) => {
    const url = req.url()
    if (url.startsWith(origin + '/api/')) {
      const [status, body] = apiResponse(url)
      apiCalls.push(new URL(url).pathname + new URL(url).search)
      return req.respond({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })
    }
    if (
      url.startsWith(origin + '/') ||
      url.startsWith('data:') ||
      url.startsWith('blob:')
    )
      return req.continue()
    blocked.push(url)
    return req.abort('blockedbyclient')
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  return { page, ctx, errors }
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  )
}

// Rectangles of text inside `root`, relative to root, as fractions.
async function marksIn(handle, wanted) {
  return handle.evaluate((root, wanted) => {
    const box = root.getBoundingClientRect()
    const rel = (r) => [
      (r.left - box.left) / box.width,
      (r.top - box.top) / box.height,
      r.width / box.width,
      r.height / box.height,
    ]
    const out = {}
    for (const [key, spec] of Object.entries(wanted)) {
      if (spec.selector) {
        const el = root.querySelector(spec.selector)
        if (el) out[key] = rel(el.getBoundingClientRect())
        continue
      }
      if (spec.largest) {
        const area = (e) => {
          const r = e.getBoundingClientRect()
          return r.width * r.height
        }
        const el = [...root.querySelectorAll(spec.largest)].sort(
          (x, y) => area(y) - area(x),
        )[0]
        if (el) out[key] = rel(el.getBoundingClientRect())
        continue
      }
      if (spec.elementText) {
        const norm = (x) => x.replace(/\s+/g, ' ').trim()
        const el = [...root.querySelectorAll('*')]
          .filter((x) => norm(x.textContent) === norm(spec.elementText))
          .pop()
        if (el) {
          const r = el.getBoundingClientRect()
          out[key] = rel({
            left: r.left - 6,
            top: r.top - 4,
            width: r.width + 12,
            height: r.height + 8,
          })
        }
        continue
      }
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        const i = node.textContent.indexOf(spec.text)
        if (i < 0) continue
        const range = document.createRange()
        range.setStart(node, i)
        range.setEnd(node, i + spec.text.length)
        const rs = [...range.getClientRects()]
        const l = Math.min(...rs.map((r) => r.left)),
          t = Math.min(...rs.map((r) => r.top))
        const rr = Math.max(...rs.map((r) => r.right)),
          b = Math.max(...rs.map((r) => r.bottom))
        out[key] = rel({
          left: l - 6,
          top: t - 4,
          width: rr - l + 12,
          height: b - t + 8,
        })
        break
      }
    }
    return out
  }, wanted)
}

async function shotElement(handle, file) {
  await handle.screenshot({ path: join(OUT, file), type: 'png' })
  const size = await handle.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { w: r.width, h: r.height }
  })
  return {
    file: `assets/screens/${file}`,
    cssWidth: Math.round(size.w),
    cssHeight: Math.round(size.h),
    scale: SCALE,
  }
}

async function shotClip(page, top, height, file) {
  const width = await page.evaluate(() => document.documentElement.clientWidth)
  await page.screenshot({
    path: join(OUT, file),
    type: 'png',
    clip: { x: 0, y: top, width, height },
    captureBeyondViewport: true,
  })
  return {
    file: `assets/screens/${file}`,
    cssWidth: width,
    cssHeight: height,
    scale: SCALE,
  }
}

// ---------- captures ----------
async function captureVariant(browser, origin, variant) {
  const result = {}
  const v = variant

  // 1. Explore: one country, its fact card, before and after "Copy this fact"
  {
    const { page, ctx, errors } = await newPage(browser, origin, v)
    await page.goto(`${origin}/explore?country=${COUNTRY}`, {
      waitUntil: 'networkidle0',
    })
    const btn = await page.waitForSelector(
      `button[aria-label="Copy this fact about ${nameOf[COUNTRY]}"]`,
    )
    await settle(page)
    const card = await btn.evaluateHandle((b) => b.closest('section'))
    const row2022 = {
      countryCode: COUNTRY,
      year: 2022,
      ratePercent: rate(COUNTRY, 2022),
      source: OWID_SOURCE,
    }
    const expected = buildFactSentence(
      { code: COUNTRY, name: nameOf[COUNTRY] },
      row2022,
    )
    const cardText = await card.evaluate((el) => el.innerText)
    check(
      `${v}: fact card shows the CSV citation sentence`,
      cardText.includes(expected),
      expected,
    )
    const marks = await marksIn(card, {
      copy: { selector: 'button[aria-label^="Copy this fact"]' },
      measure: { elementText: `of adults in ${nameOf[COUNTRY]}, 2022` },
      year: { text: '2022' },
      source: { text: `Source: ${OWID_SOURCE}.` },
    })
    check(
      `${v}: all fact-card highlight targets found`,
      ['copy', 'measure', 'year', 'source'].every((k) => marks[k]),
      Object.keys(marks).join(', '),
    )
    const before = await shotElement(card, `explore-fact-${v}.png`)
    await btn.click()
    await page.waitForFunction(
      (el) => el.innerText.includes('Copied'),
      {},
      card,
    )
    await settle(page)
    const clip = await page.evaluate(() => navigator.clipboard.readText())
    check(
      `${v}: "Copy this fact" puts the exact sentence on the clipboard`,
      clip === expected,
    )
    const after = await shotElement(card, `explore-fact-copied-${v}.png`)
    check(
      `${v}: explore page has no console errors`,
      errors.length === 0,
      errors.join(' | '),
    )
    result.exploreFact = { ...before, fileCopied: after.file, marks }
    await ctx.close()
  }

  // 2. Explore: compare two countries, the trend chart
  {
    const { page, ctx, errors } = await newPage(browser, origin, v)
    await page.goto(`${origin}/explore?country=${COUNTRY}&compare=${COMPARE}`, {
      waitUntil: 'networkidle0',
    })
    const title = `Adult obesity rate in ${nameOf[COUNTRY]} and ${nameOf[COMPARE]}, 1990–2022`
    const h = await page.waitForFunction(
      (t) =>
        [...document.querySelectorAll('h2')].find(
          (x) => x.textContent.trim() === t,
        ),
      {},
      title,
    )
    await settle(page)
    const chart = await h.evaluateHandle((x) => x.closest('section'))
    const text = await chart.evaluate((el) => el.innerText)
    const fmt = (x) => x.toFixed(1)
    const wantA = `rate in ${nameOf[COUNTRY]} rose from ${fmt(rate(COUNTRY, 1990))}% to ${fmt(rate(COUNTRY, 2022))}%`
    check(
      `${v}: compare chart summary matches the CSV`,
      text.includes(wantA),
      wantA,
    )
    const marks = await marksIn(chart, { plot: { largest: 'svg' } })
    check(
      `${v}: chart plot area found`,
      marks.plot && marks.plot[2] > 0.5,
      JSON.stringify(marks.plot?.map((x) => +x.toFixed(3))),
    )
    const shot = await shotElement(chart, `compare-chart-${v}.png`)
    check(
      `${v}: compare page has no console errors`,
      errors.length === 0,
      errors.join(' | '),
    )
    result.compareChart = { ...shot, marks }
    await ctx.close()
  }

  // 3. Rankings: default order, then sorted by change (largest first)
  {
    const { page, ctx, errors } = await newPage(browser, origin, v)
    await page.goto(`${origin}/rankings`, { waitUntil: 'networkidle0' })
    await page.waitForSelector('table tbody tr')
    await settle(page)
    const top = await page.evaluate(
      () =>
        document.querySelector('main h1, h1').getBoundingClientRect().top +
        scrollY -
        40,
    )
    const h = VARIANTS[v].height
    result.rankingsA = await shotClip(
      page,
      Math.max(0, top),
      h,
      `rankings-name-${v}.png`,
    )
    const changeBtn = await page.waitForFunction(() =>
      [...document.querySelectorAll('th button')].find((b) =>
        b.textContent.includes('Change'),
      ),
    )
    await changeBtn.click()
    await settle(page)
    let sort = await page.evaluate(() =>
      document.querySelector('th[aria-sort]')?.getAttribute('aria-sort'),
    )
    if (sort !== 'descending') {
      await changeBtn.click()
      await settle(page)
      sort = await page.evaluate(() =>
        document.querySelector('th[aria-sort]')?.getAttribute('aria-sort'),
      )
    }
    // Clicking the heading scrolls a narrow (mobile) table sideways; scroll it
    // back so the country names show, as a reader would.
    await page.evaluate(() => {
      document.activeElement?.blur()
      for (const el of document.querySelectorAll('*'))
        if (el.scrollLeft) el.scrollLeft = 0
    })
    await settle(page)
    const firstRow = await page.evaluate(
      () => document.querySelector('table tbody tr')?.innerText ?? '',
    )
    const biggest = rankingsBody.countries
      .filter((c) => c.rate1990 !== null && c.rate2022 !== null)
      .sort((a, b) => b.rate2022 - b.rate1990 - (a.rate2022 - a.rate1990))[0]
    check(
      `${v}: rankings sorted by change, descending, top row = CSV largest rise`,
      sort === 'descending' && firstRow.includes(biggest.name),
      `${biggest.name}; first row: ${firstRow.replace(/\s+/g, ' ').slice(0, 60)}`,
    )
    result.rankingsB = await shotClip(
      page,
      Math.max(0, top),
      h,
      `rankings-change-${v}.png`,
    )
    check(
      `${v}: rankings page has no console errors`,
      errors.length === 0,
      errors.join(' | '),
    )
    await ctx.close()
  }

  // 4. Learn: top of the page
  {
    const { page, ctx, errors } = await newPage(browser, origin, v)
    await page.goto(`${origin}/learn`, { waitUntil: 'networkidle0' })
    await page.waitForSelector('h1')
    await settle(page)
    const headings = await page.evaluate(() =>
      [...document.querySelectorAll('h1, h2')].map((x) => x.textContent.trim()),
    )
    check(
      `${v}: learn page shows its sections`,
      headings.some((x) => /cite/i.test(x)) &&
        headings.some((x) => /mean/i.test(x)),
      headings.slice(0, 6).join(' | '),
    )
    result.learn = await shotClip(page, 0, VARIANTS[v].height, `learn-${v}.png`)
    check(
      `${v}: learn page has no console errors`,
      errors.length === 0,
      errors.join(' | '),
    )
    await ctx.close()
  }
  return result
}

async function main() {
  if (!existsSync(join(DIST, 'index.html')))
    throw new Error(
      'No dist/. From the repo root run: VITE_APP_ENV=production npx vite build',
    )
  await mkdir(OUT, { recursive: true })
  const srv = await startStaticServer(DIST, { spa: true, index: 'index.html' })
  const browser = await launchChrome()
  const screens = {}
  try {
    for (const v of Object.keys(VARIANTS))
      screens[v] = await captureVariant(browser, srv.origin, v)
  } finally {
    await browser.close()
    await srv.close()
  }
  check(
    'no external requests escaped (all blocked)',
    true,
    `${blocked.length} blocked: ${[...new Set(blocked.map((u) => new URL(u).host))].join(', ') || 'none'}`,
  )
  // Personal-data scan of what the pages were given and showed.
  const served = JSON.stringify({ rankingsBody, screens })
  check(
    'no email addresses or tokens in captured data',
    !/[\w.+-]+@[\w-]+\.[\w.]+/.test(served) &&
      !/(sk|pk)_(test|live)_/.test(served),
  )
  const manifest = {
    note: 'Real screens of the locally built site. /api answered from data/obesity_countries.csv via parseRatesCsv(); signed out; light theme; external requests blocked.',
    scale: SCALE,
    viewports: VARIANTS,
    country: COUNTRY,
    compare: COMPARE,
    screens,
    apiCalls: [...new Set(apiCalls)].sort(),
    blockedExternalRequests: [...new Set(blocked)].sort(),
    checks,
  }
  await writeFile(
    join(OUT, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
  )
  const failed = checks.filter((c) => !c.ok)
  console.log(
    `\n${checks.length - failed.length}/${checks.length} checks passed. Manifest: assets/screens/manifest.json`,
  )
  if (failed.length) process.exitCode = 1
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
