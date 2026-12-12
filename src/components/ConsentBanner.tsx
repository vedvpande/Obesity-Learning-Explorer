import { useConsent } from '../hooks/useConsent.ts'
import {
  analyticsConfigured,
  openConsentChoice,
  setConsent,
} from '../lib/analytics.ts'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-300'
const button = `rounded-lg px-4 py-2 text-sm font-semibold ${focusRing}`

// Asks once whether we may count how the site is used. Both choices are
// equally easy, and nothing is recorded until "Allow" is pressed.
export function ConsentBanner() {
  const { consent, choiceOpen } = useConsent()
  if (!analyticsConfigured() || (consent !== null && !choiceOpen)) return null

  return (
    <section
      aria-labelledby="consent-heading"
      className="sticky bottom-0 z-50 border-t border-slate-300 bg-white px-4 py-4 shadow-lg dark:border-slate-600 dark:bg-slate-800"
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="consent-heading" className="font-semibold">
            Help us improve the site?
          </h2>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
            With your OK we count simple actions, like which country was looked
            up. Never your name, email, notes or any health information.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setConsent('denied')}
            className={`${button} border border-slate-400 hover:bg-slate-100 dark:border-slate-500 dark:hover:bg-slate-700`}
          >
            No thanks
          </button>
          <button
            type="button"
            onClick={() => setConsent('granted')}
            className={`${button} bg-teal-700 text-white hover:bg-teal-800`}
          >
            Allow
          </button>
        </div>
      </div>
    </section>
  )
}

// Lets visitors change their answer at any time (shown in the footer).
export function ConsentSettingsButton() {
  const { consent } = useConsent()
  if (!analyticsConfigured() || consent === null) return null
  return (
    <button
      type="button"
      onClick={openConsentChoice}
      className={`mt-2 rounded underline hover:text-teal-700 dark:hover:text-teal-300 ${focusRing}`}
    >
      Analytics choice: {consent === 'granted' ? 'allowed' : 'not allowed'}
    </button>
  )
}
