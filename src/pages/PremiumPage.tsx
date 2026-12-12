import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { startCheckout } from '../api/client.ts'
import { useAuth } from '../auth/auth.ts'
import {
  ACTIVATION_POLL_MS,
  ACTIVATION_POLL_TRIES,
  goTo,
  paymentsEnabled,
} from '../lib/premium.ts'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-300'
const linkClass = `font-semibold text-teal-700 underline hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200 ${focusRing}`

function PremiumPage() {
  const { status, user, refresh } = useAuth()
  const [searchParams] = useSearchParams()
  const returned = searchParams.get('checkout')
  const isPremium = user?.isPremium === true
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [waitedOut, setWaitedOut] = useState(false)

  // Back from a successful payment but not Premium yet: keep checking.
  useEffect(() => {
    if (returned !== 'success' || isPremium || status !== 'signedIn') return
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      void refresh()
      if (tries >= ACTIVATION_POLL_TRIES) {
        clearInterval(timer)
        setWaitedOut(true)
      }
    }, ACTIVATION_POLL_MS)
    return () => clearInterval(timer)
  }, [returned, isPremium, status, refresh])

  async function handleUpgrade() {
    setBusy(true)
    setError('')
    try {
      const { url } = await startCheckout()
      goTo.url(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  // Stripe is a sandbox for the development and test sites only.
  if (!paymentsEnabled()) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Premium</h1>
        <p className="mt-4 text-slate-700 dark:text-slate-300">
          Payments are not available on this site. Every feature is free for
          everyone.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Premium</h1>

      <p className="mt-4 rounded-lg border border-amber-400 bg-amber-50 p-4 text-amber-950 dark:border-amber-500 dark:bg-amber-950 dark:text-amber-100">
        <strong>Test mode only.</strong> This is a demo of payments for a
        learning project: no real money is ever taken. To try it, use
        Stripe&rsquo;s test card{' '}
        <span className="font-mono">4242 4242 4242 4242</span>, any future
        expiry date and any 3-digit CVC.
      </p>

      <p className="mt-4 text-slate-700 dark:text-slate-300">
        Premium is a one-time $5 (test) upgrade that supports the project. Every
        feature of the site stays free for everyone.
      </p>

      <div aria-live="polite" className="mt-6">
        {returned === 'cancelled' && !isPremium && (
          <p>Checkout cancelled. You have not been charged.</p>
        )}
        {returned === 'success' && isPremium && (
          <p className="font-semibold">Thank you! You now have Premium.</p>
        )}
        {returned === 'success' && !isPremium && status === 'signedIn' && (
          <p>
            {waitedOut
              ? 'Payment received. Premium is taking longer than usual to switch on: reload this page in a minute.'
              : 'Payment received. Switching on Premium…'}
          </p>
        )}
      </div>

      <div className="mt-6">
        {status === 'loading' && <p>Loading…</p>}

        {status === 'signedOut' && (
          <p>
            <Link to="/login?next=%2Fpremium" className={linkClass}>
              Sign in to upgrade
            </Link>
          </p>
        )}

        {status === 'signedIn' && isPremium && (
          <p className="inline-flex items-center gap-2 rounded-lg bg-teal-50 px-4 py-2 font-semibold text-teal-900 dark:bg-teal-950 dark:text-teal-100">
            <span aria-hidden="true">✓</span> You have Premium
          </p>
        )}

        {status === 'signedIn' && !isPremium && returned !== 'success' && (
          <button
            type="button"
            onClick={handleUpgrade}
            disabled={busy}
            className={`rounded-lg bg-teal-700 px-6 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-60 ${focusRing}`}
          >
            {busy
              ? 'Opening Stripe Checkout…'
              : 'Upgrade to Premium ($5, test)'}
          </button>
        )}

        {error && (
          <p role="alert" className="mt-3 text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}

export default PremiumPage
