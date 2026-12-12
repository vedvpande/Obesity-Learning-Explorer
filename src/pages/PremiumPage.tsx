import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { startCheckout } from '../api/client.ts'
import { useAuth } from '../auth/auth.ts'
import { Loading } from '../components/ui/DataState.tsx'
import Icon from '../components/ui/Icon.tsx'
import Notice from '../components/ui/Notice.tsx'
import PageHeader from '../components/ui/PageHeader.tsx'
import { buttonClass, pageContainer } from '../components/ui/styles.ts'
import {
  ACTIVATION_POLL_MS,
  ACTIVATION_POLL_TRIES,
  goTo,
  paymentsEnabled,
} from '../lib/premium.ts'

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
      <div className={`${pageContainer} pt-12 pb-8 lg:pt-16`}>
        <PageHeader
          eyebrow="Support the project"
          title="Premium"
          lead="Payments are not available on this site. Every feature is free for everyone."
        />
      </div>
    )
  }

  return (
    <div className={`${pageContainer} pt-12 pb-8 lg:pt-16`}>
      <PageHeader
        eyebrow="Support the project"
        title="Premium"
        lead="An optional way to support this learning project."
      />

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-16">
        <div className="max-w-prose space-y-6">
          <Notice tone="warning" title="Test mode only.">
            <p>
              This is a demo of payments for a learning project: no real money
              is ever taken. To try it, use Stripe&rsquo;s test card{' '}
              <span className="font-mono font-semibold">
                4242 4242 4242 4242
              </span>
              , any future expiry date and any 3-digit CVC.
            </p>
          </Notice>
          <p className="text-base leading-8 text-ink-2 sm:text-lg">
            Premium is a one-time $5 (test) upgrade that supports the project.
            Every feature of the site stays free for everyone.
          </p>
        </div>

        <section
          aria-labelledby="upgrade-heading"
          className="self-start rounded-lg border border-line bg-surface p-6 shadow-sm"
        >
          <h2
            id="upgrade-heading"
            className="text-meta font-semibold tracking-label text-ink-2 uppercase"
          >
            One-time upgrade
          </h2>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="font-serif text-title font-semibold text-ink">
              $5
            </span>
            <span className="text-sm text-ink-2">test payment</span>
          </p>

          <div aria-live="polite" className="mt-4 text-sm text-ink">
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

          <div className="mt-4">
            {status === 'loading' && <Loading label="Loading…" />}

            {status === 'signedOut' && (
              <Link
                to="/login?next=%2Fpremium"
                className={`${buttonClass('secondary')} w-full`}
              >
                Sign in to upgrade
              </Link>
            )}

            {status === 'signedIn' && isPremium && (
              <p className="flex items-center gap-2 rounded-md bg-success-soft px-4 py-3 font-semibold text-ink">
                <Icon name="check" className="text-success" />
                You have Premium
              </p>
            )}

            {status === 'signedIn' && !isPremium && returned !== 'success' && (
              <button
                type="button"
                onClick={handleUpgrade}
                disabled={busy}
                className={`${buttonClass('primary', 'lg')} w-full`}
              >
                {busy
                  ? 'Opening Stripe Checkout…'
                  : 'Upgrade to Premium ($5, test)'}
              </button>
            )}

            {error && (
              <Notice tone="error" role="alert" className="mt-4">
                {error}
              </Notice>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

export default PremiumPage
