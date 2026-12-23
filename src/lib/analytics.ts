// Privacy-first analytics with PostHog. See docs/analytics.md.
//
// - Nothing happens until the visitor says yes: before that, posthog-js is
//   not even downloaded, so no request can reach PostHog.
// - Anonymous: no identify(), no person profiles, no names, emails or ids.
// - Only the events below, each with only its listed properties. Health
//   numbers (rates), notes and anything typed by the user are never sent.
// - No autocapture, pageviews, session recording, surveys or remote config.
import type { CaptureResult, PostHog, PostHogConfig } from 'posthog-js'

type NoProperties = Record<never, never>

export type SortColumn = 'name' | 'rate1990' | 'rate2022' | 'change'

// The ONLY events we send, and the ONLY properties each may carry.
// Keep this in sync with the table in docs/analytics.md.
export type AnalyticsEvents = {
  country_looked_up: { country: string }
  fact_copied: { source: 'explore' | 'report'; fact_count: number }
  fact_saved: { country: string }
  fact_deleted: NoProperties
  note_edited: NoProperties
  report_viewed: { fact_count: number }
  rankings_sorted: {
    sort_by: SortColumn
    direction: 'ascending' | 'descending'
  }
  signed_in: NoProperties
}
export type AnalyticsEvent = keyof AnalyticsEvents

const isCountry = (v: unknown) => typeof v === 'string' && /^[A-Z]{3}$/.test(v)
const isCount = (v: unknown) =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10_000
const oneOf =
  (...allowed: string[]) =>
  (v: unknown) =>
    typeof v === 'string' && allowed.includes(v)

// Checked again at run time, so a wrong value can never slip through.
const ALLOWED: {
  [E in AnalyticsEvent]: Record<
    keyof AnalyticsEvents[E],
    (v: unknown) => boolean
  >
} = {
  country_looked_up: { country: isCountry },
  fact_copied: { source: oneOf('explore', 'report'), fact_count: isCount },
  fact_saved: { country: isCountry },
  fact_deleted: {},
  note_edited: {},
  report_viewed: { fact_count: isCount },
  rankings_sorted: {
    sort_by: oneOf('name', 'rate1990', 'rate2022', 'change'),
    direction: oneOf('ascending', 'descending'),
  },
  signed_in: {},
}

export const EVENT_NAMES = Object.keys(ALLOWED) as AnalyticsEvent[]

// Returns exactly the allowed properties, or null if any value is wrong.
export function cleanProperties<E extends AnalyticsEvent>(
  event: E,
  properties: Record<string, unknown>,
): Record<string, unknown> | null {
  const rules = ALLOWED[event] as Record<string, (v: unknown) => boolean>
  if (!rules) return null
  const clean: Record<string, unknown> = {}
  for (const [key, check] of Object.entries(rules)) {
    if (!check(properties[key])) return null
    clean[key] = properties[key]
  }
  return clean
}

// Last line of defence inside PostHog itself: drop anything that is not one
// of our events (e.g. $pageview, $autocapture, $opt_in, $exception).
export function onlyOurEvents(result: CaptureResult | null) {
  if (!result) return null
  return (EVENT_NAMES as string[]).includes(result.event) ? result : null
}

export const DEFAULT_HOST = 'https://us.i.posthog.com'

export function posthogConfig(host: string): Partial<PostHogConfig> {
  return {
    api_host: host,
    person_profiles: 'never', // anonymous: no person profiles at all
    persistence: 'localStorage', // no cookies
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_exceptions: false,
    capture_performance: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    rageclick: false,
    disable_session_recording: true,
    session_recording: { maskAllInputs: true, maskTextSelector: '*' },
    mask_all_text: true,
    mask_all_element_attributes: true,
    disable_surveys: true,
    disable_web_experiments: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_external_dependency_loading: true,
    // No remote config: settings in the PostHog dashboard cannot switch
    // recording or autocapture back on.
    advanced_disable_flags: true,
    before_send: onlyOurEvents,
  }
}

// ---------- consent ----------

export type Consent = 'granted' | 'denied'
export const CONSENT_KEY = 'analytics-consent'

type ConsentState = { consent: Consent | null; choiceOpen: boolean }
let state: ConsentState = { consent: null, choiceOpen: false }
let loaded = false
const listeners = new Set<() => void>()

function readStoredConsent(): Consent | null {
  try {
    const value = window.localStorage.getItem(CONSENT_KEY)
    return value === 'granted' || value === 'denied' ? value : null
  } catch {
    return null // private mode or blocked storage: ask again
  }
}

function setState(next: Partial<ConsentState>) {
  state = { ...state, ...next }
  listeners.forEach((listener) => listener())
}

export function getConsentState(): ConsentState {
  if (!loaded) {
    loaded = true
    state = { consent: readStoredConsent(), choiceOpen: false }
  }
  return state
}

export function subscribeConsent(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Analytics only exists when a key is configured (never in tests or forks).
export function analyticsConfigured() {
  return Boolean(import.meta.env.VITE_POSTHOG_KEY)
}

export function setConsent(consent: Consent) {
  try {
    window.localStorage.setItem(CONSENT_KEY, consent)
  } catch {
    // storage blocked: the choice lasts for this visit only
  }
  setState({ consent, choiceOpen: false })
  if (consent === 'granted') void start()
  else stop()
}

export function openConsentChoice() {
  setState({ choiceOpen: true })
}

// ---------- PostHog ----------

let client: PostHog | null = null
let starting: Promise<PostHog | null> | null = null

function start(): Promise<PostHog | null> {
  const key = import.meta.env.VITE_POSTHOG_KEY
  if (!key || getConsentState().consent !== 'granted') {
    return Promise.resolve(null)
  }
  if (client) {
    // Said no earlier in this visit, now yes again. No "$opt_in" event.
    client.opt_in_capturing({ captureEventName: false })
    return Promise.resolve(client)
  }
  starting ??= import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(
        key,
        posthogConfig(import.meta.env.VITE_POSTHOG_HOST || DEFAULT_HOST),
      )
      client = posthog
      return posthog
    })
    .catch(() => {
      starting = null // e.g. blocked by an ad blocker: the site still works
      return null
    })
  return starting
}

function stop() {
  if (!client) return
  client.opt_out_capturing()
  client.reset() // forget the anonymous id stored in this browser
}

// Called once when the site loads: starts PostHog only if the visitor
// already said yes on an earlier visit.
export function initAnalytics() {
  if (getConsentState().consent === 'granted') void start()
}

// Records one event, if (and only if) the visitor said yes.
export function track<E extends AnalyticsEvent>(
  event: E,
  ...[properties]: keyof AnalyticsEvents[E] extends never
    ? []
    : [AnalyticsEvents[E]]
): void {
  if (!analyticsConfigured() || getConsentState().consent !== 'granted') return
  const clean = cleanProperties(
    event,
    (properties ?? {}) as Record<string, unknown>,
  )
  if (!clean) return
  void start().then((posthog) => posthog?.capture(event, clean))
}

// For tests only: forget everything this module remembers.
export function resetAnalyticsForTests() {
  state = { consent: null, choiceOpen: false }
  loaded = false
  client = null
  starting = null
  listeners.clear()
}
