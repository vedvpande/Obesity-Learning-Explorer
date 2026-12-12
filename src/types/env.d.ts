// Public settings baked into the website at build time (VITE_ prefix).
// Never put a secret in a VITE_ variable: everyone can read it.
interface ImportMetaEnv {
  // local | development | staging | production (payments are off in production)
  readonly VITE_APP_ENV?: string
  readonly VITE_GOOGLE_CLIENT_ID?: string
  readonly VITE_TURNSTILE_SITE_KEY?: string
  // PostHog public project key and host (analytics, only after consent)
  readonly VITE_POSTHOG_KEY?: string
  readonly VITE_POSTHOG_HOST?: string
}
