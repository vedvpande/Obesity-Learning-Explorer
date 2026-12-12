import { readFileSync } from 'node:fs'
import posthog from 'posthog-js'
import {
  CONSENT_KEY,
  EVENT_NAMES,
  cleanProperties,
  initAnalytics,
  onlyOurEvents,
  resetAnalyticsForTests,
  setConsent,
  track,
} from './analytics.ts'

vi.mock('posthog-js', () => ({
  default: {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
    reset: vi.fn(),
  },
}))

// Lets the dynamic import('posthog-js') and its .then() run.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

beforeEach(() => {
  resetAnalyticsForTests()
  window.localStorage.clear()
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test_key')
  vi.stubEnv('VITE_POSTHOG_HOST', 'https://us.i.posthog.com')
  vi.mocked(posthog.init).mockClear()
  vi.mocked(posthog.capture).mockClear()
  vi.mocked(posthog.identify).mockClear()
  vi.mocked(posthog.opt_in_capturing).mockClear()
  vi.mocked(posthog.opt_out_capturing).mockClear()
  vi.mocked(posthog.reset).mockClear()
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('before the visitor says yes', () => {
  test('nothing is started or sent', async () => {
    initAnalytics()
    track('country_looked_up', { country: 'GBR' })
    track('signed_in')
    await settle()
    expect(posthog.init).not.toHaveBeenCalled()
    expect(posthog.capture).not.toHaveBeenCalled()
  })

  test('after "No thanks", still nothing is started or sent', async () => {
    setConsent('denied')
    track('country_looked_up', { country: 'GBR' })
    await settle()
    expect(window.localStorage.getItem(CONSENT_KEY)).toBe('denied')
    expect(posthog.init).not.toHaveBeenCalled()
    expect(posthog.capture).not.toHaveBeenCalled()
  })

  test('without a PostHog key, even "Allow" sends nothing', async () => {
    vi.stubEnv('VITE_POSTHOG_KEY', '')
    setConsent('granted')
    track('country_looked_up', { country: 'GBR' })
    await settle()
    expect(posthog.init).not.toHaveBeenCalled()
    expect(posthog.capture).not.toHaveBeenCalled()
  })
})

describe('after "Allow"', () => {
  test('PostHog starts once, private and anonymous', async () => {
    setConsent('granted')
    await settle()
    expect(posthog.init).toHaveBeenCalledTimes(1)
    const [key, config] = vi.mocked(posthog.init).mock.calls[0]!
    expect(key).toBe('phc_test_key')
    expect(config).toMatchObject({
      api_host: 'https://us.i.posthog.com',
      person_profiles: 'never',
      persistence: 'localStorage',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      session_recording: { maskAllInputs: true },
      mask_all_text: true,
      mask_all_element_attributes: true,
      disable_surveys: true,
      advanced_disable_flags: true,
    })
  })

  test('an event is sent with exactly its listed properties', async () => {
    setConsent('granted')
    track('country_looked_up', { country: 'GBR' })
    await settle()
    expect(posthog.capture).toHaveBeenCalledWith('country_looked_up', {
      country: 'GBR',
    })
  })

  test('extra properties (like a rate or a note) are stripped', async () => {
    setConsent('granted')
    track('country_looked_up', {
      country: 'GBR',
      ratePercent: 26.9,
      note: 'my essay',
    } as never)
    await settle()
    expect(posthog.capture).toHaveBeenCalledWith('country_looked_up', {
      country: 'GBR',
    })
  })

  test.each([
    ['a country name instead of a code', { country: 'United Kingdom' }],
    ['a lowercase code', { country: 'gbr' }],
    ['a missing country', {}],
  ])('an event with %s is dropped', async (_label, properties) => {
    setConsent('granted')
    track('country_looked_up', properties as never)
    await settle()
    expect(posthog.capture).not.toHaveBeenCalled()
  })

  test('identify() is never called: events stay anonymous', async () => {
    setConsent('granted')
    track('signed_in')
    track('report_viewed', { fact_count: 3 })
    track('fact_saved', { country: 'FRA' })
    await settle()
    expect(posthog.capture).toHaveBeenCalledTimes(3)
    expect(posthog.identify).not.toHaveBeenCalled()
  })

  test('the choice is remembered on the next visit', async () => {
    setConsent('granted')
    await settle() // the first page finishes starting PostHog
    resetAnalyticsForTests() // a new page load: memory gone, storage kept
    vi.mocked(posthog.init).mockClear()
    initAnalytics()
    await settle()
    expect(posthog.init).toHaveBeenCalledTimes(1)
  })

  test('changing to "No thanks" stops capturing and forgets the id', async () => {
    setConsent('granted')
    await settle()
    setConsent('denied')
    track('country_looked_up', { country: 'GBR' })
    await settle()
    expect(posthog.opt_out_capturing).toHaveBeenCalled()
    expect(posthog.reset).toHaveBeenCalled()
    expect(posthog.capture).not.toHaveBeenCalled()
  })

  test('saying yes again does not send an extra "$opt_in" event', async () => {
    setConsent('granted')
    await settle()
    setConsent('denied')
    setConsent('granted')
    await settle()
    expect(posthog.opt_in_capturing).toHaveBeenCalledWith({
      captureEventName: false,
    })
    expect(posthog.init).toHaveBeenCalledTimes(1)
  })
})

describe('the allowed events', () => {
  test('PostHog drops every event that is not ours', () => {
    const result = (event: string) =>
      ({ uuid: 'x', event, properties: {} }) as never
    for (const event of [
      '$pageview',
      '$autocapture',
      '$opt_in',
      '$exception',
    ]) {
      expect(onlyOurEvents(result(event))).toBeNull()
    }
    expect(onlyOurEvents(result('country_looked_up'))).not.toBeNull()
  })

  test('no event can carry health data or personal details', () => {
    const forbidden =
      /rate|percent|bmi|weight|height|note|name$|email|user|id$|sub$/i
    const samples: Record<string, Record<string, unknown>> = {
      country_looked_up: { country: 'GBR' },
      fact_copied: { source: 'report', fact_count: 2 },
      fact_saved: { country: 'GBR' },
      fact_deleted: {},
      note_edited: {},
      report_viewed: { fact_count: 2 },
      rankings_sorted: { sort_by: 'rate2022', direction: 'descending' },
      signed_in: {},
    }
    expect(Object.keys(samples).sort()).toEqual([...EVENT_NAMES].sort())
    for (const event of EVENT_NAMES) {
      const clean = cleanProperties(event, samples[event]!)
      expect(clean, event).toEqual(samples[event])
      for (const key of Object.keys(clean!)) {
        expect(key, `${event}.${key}`).not.toMatch(forbidden)
      }
    }
  })

  test('docs/analytics.md lists exactly the events the code can send', () => {
    const doc = readFileSync('docs/analytics.md', 'utf8')
    const section = doc.split('## Events')[1]!.split('\n## ')[0]!
    const documented = [...section.matchAll(/^\| `([a-z_]+)`/gm)].map(
      (m) => m[1],
    )
    expect(documented.sort()).toEqual([...EVENT_NAMES].sort())
  })
})
