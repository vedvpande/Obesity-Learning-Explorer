import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { signInWithGoogle } from '../api/client.ts'
import { safeNext, useAuth } from '../auth/auth.ts'
import { loadScript } from '../lib/loadScript.ts'
import { track } from '../lib/analytics.ts'
import { Loading } from '../components/ui/DataState.tsx'
import Icon from '../components/ui/Icon.tsx'
import Notice from '../components/ui/Notice.tsx'
import PageHeader from '../components/ui/PageHeader.tsx'

const TURNSTILE_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const GOOGLE_SRC = 'https://accounts.google.com/gsi/client'

// Step 1: the Turnstile "are you human?" check.
// Step 2: once it passes, the official Sign in with Google button appears.
// Both tokens go to POST /api/auth/google, which checks them on the server.
function LoginPage() {
  const { status, refresh } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID
  const configured = Boolean(siteKey && clientId)

  const turnstileBox = useRef<HTMLDivElement>(null)
  const googleBox = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | undefined>(undefined)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // Show the Turnstile widget.
  useEffect(() => {
    if (!siteKey || !clientId || status !== 'signedOut') return
    let cancelled = false
    loadScript(TURNSTILE_SRC)
      .then(() => {
        if (cancelled || !turnstileBox.current || !window.turnstile) return
        widgetId.current = window.turnstile.render(turnstileBox.current, {
          sitekey: siteKey,
          theme: 'auto',
          callback: (token) => {
            setTurnstileToken(token)
            setError('')
          },
          'expired-callback': () => setTurnstileToken(null),
          'error-callback': () =>
            setError("The human check couldn't load. Please reload the page."),
        })
      })
      .catch(() =>
        setError("The human check couldn't load. Please reload the page."),
      )
    return () => {
      cancelled = true
      if (widgetId.current) window.turnstile?.remove(widgetId.current)
      widgetId.current = undefined
    }
  }, [siteKey, clientId, status])

  // After Turnstile passes, show the Google button.
  useEffect(() => {
    if (!turnstileToken || !clientId) return
    let cancelled = false
    loadScript(GOOGLE_SRC)
      .then(() => {
        if (cancelled || !googleBox.current || !window.google) return
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async ({ credential }) => {
            setMessage('Signing you in…')
            setError('')
            try {
              await signInWithGoogle(credential, turnstileToken)
              await refresh()
              track('signed_in')
              navigate(next, { replace: true })
            } catch (err) {
              setMessage('')
              setError(
                `${err instanceof Error ? err.message : "Sign-in didn't work."} Please complete the check again.`,
              )
              // A Turnstile token can only be used once.
              setTurnstileToken(null)
              window.turnstile?.reset(widgetId.current)
            }
          },
        })
        window.google.accounts.id.renderButton(googleBox.current, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
        })
      })
      .catch(() =>
        setError("Google sign-in couldn't load. Please reload the page."),
      )
    return () => {
      cancelled = true
    }
  }, [turnstileToken, clientId, refresh, navigate, next])

  if (status === 'signedIn') return <Navigate to={next} replace />

  const humanDone = turnstileToken !== null

  return (
    <div>
      <PageHeader
        variant="app"
        title="Sign in"
        lead="Sign in with your Google account to save facts to My Report. We only keep your name and email, never health information."
      />

      {!configured && (
        <Notice tone="warning" role="alert" className="mt-8">
          Sign-in isn't set up on this site yet.
        </Notice>
      )}

      {configured && status === 'loading' && (
        <div className="mt-8">
          <Loading label="Checking sign-in…" />
        </div>
      )}

      {configured && status === 'signedOut' && (
        <ol className="mt-10 space-y-0">
          <li className="relative pb-8 pl-12">
            <StepMarker number={1} done={humanDone} />
            <span
              aria-hidden="true"
              className="absolute top-8 bottom-0 left-4 w-px bg-line"
            />
            <section aria-labelledby="human-check">
              <h2
                id="human-check"
                className="pt-1 text-base font-semibold text-ink"
              >
                1. Quick human check
              </h2>
              <p className="mt-1 text-sm text-ink-2">
                Stops automated sign-ups. It usually completes on its own.
              </p>
              <div
                ref={turnstileBox}
                data-testid="turnstile"
                className="mt-4 min-h-16"
              />
            </section>
          </li>
          <li className="relative pl-12">
            <StepMarker number={2} done={false} />
            <section aria-labelledby="google-step">
              <h2
                id="google-step"
                className="pt-1 text-base font-semibold text-ink"
              >
                2. Sign in with Google
              </h2>
              {turnstileToken ? (
                <div
                  ref={googleBox}
                  data-testid="google-button"
                  className="mt-4 min-h-11"
                />
              ) : (
                <p className="mt-1 text-sm text-ink-2">
                  Complete the human check first.
                </p>
              )}
            </section>
          </li>
        </ol>
      )}

      <p aria-live="polite" className="mt-6 min-h-6 text-sm text-ink-2">
        {message}
      </p>
      {error && (
        <Notice tone="error" role="alert" className="mt-2">
          {error}
        </Notice>
      )}

      <p className="mt-8 border-t border-line pt-6 text-sm leading-6 text-ink-2">
        New here? Signing in for the first time creates your account. You can
        use every other page without signing in.
      </p>
    </div>
  )
}

function StepMarker({ number, done }: { number: number; done: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute top-0 left-0 flex size-8 items-center justify-center rounded-full border text-sm font-semibold tabular-nums ${
        done
          ? 'border-accent bg-accent text-accent-ink'
          : 'border-line-strong bg-surface text-ink'
      }`}
    >
      {done ? <Icon name="check" size={16} /> : number}
    </span>
  )
}

export default LoginPage
