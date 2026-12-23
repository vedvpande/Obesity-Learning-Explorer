import { useConsent } from '../hooks/useConsent.ts'
import { buttonClass } from './ui/styles.ts'
import {
  analyticsConfigured,
  openConsentChoice,
  setConsent,
} from '../lib/analytics.ts'

// Asks once whether we may count how the site is used. Both choices are
// equally easy, and nothing is recorded until "Allow" is pressed.
export function ConsentBanner() {
  const { consent, choiceOpen } = useConsent()
  if (!analyticsConfigured() || (consent !== null && !choiceOpen)) return null

  return (
    <section
      aria-labelledby="consent-heading"
      className="sticky bottom-0 z-50 border-t border-line bg-surface px-4 py-4 shadow-md sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex w-full max-w-page flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="consent-heading" className="font-semibold text-ink">
            Help us improve the site?
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">
            With your OK we count simple actions, like which country was looked
            up. Never your name, email, notes or any health information.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setConsent('denied')}
            className={buttonClass('secondary')}
          >
            No thanks
          </button>
          <button
            type="button"
            onClick={() => setConsent('granted')}
            className={buttonClass('primary')}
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
      className="mt-2 text-sm text-ink-2 underline underline-offset-4 hover:text-ink"
    >
      Analytics choice: {consent === 'granted' ? 'allowed' : 'not allowed'}
    </button>
  )
}
