# Security

How Obesity Learning Explorer protects its users and their data, and what
the last security review found. The app is a learning project: it stores no
real patient or health data, only a student's name and email (from Google)
and the facts they choose to save.

## Checklist

| Check                                          | How                                                                                                                                          | Proof                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Secrets only in environment variables          | `.env` and `.env.*` are git-ignored; deploys read GitHub environment secrets. `.env.example` lists names only                                | `.gitignore`, `.github/workflows/ci-cd.yml`                       |
| Secrets reach only the CI steps that need them | No secret is set for the whole deploy job, so `npm ci` and package install scripts never see one                                             | `netlify/tests/workflow-secrets.test.ts`                          |
| Every API input validated                      | Zod on every body and query parameter; unknown fields refused (`.strict()`)                                                                  | `netlify/lib/validation.ts`, `netlify/tests/validation.test.ts`   |
| Only the signed-in user's rows                 | Every saved-facts query filters on the session's user id; another user's fact answers 404                                                    | `netlify/tests/two-users.test.ts`                                 |
| No SQL built from strings                      | Drizzle query builder only                                                                                                                   | `netlify/functions/*.ts`                                          |
| Sign-in checked on the server                  | Turnstile first, then the Google ID token (audience = our client id, verified email)                                                         | `netlify/tests/turnstile-google-csrf.test.ts`                     |
| Session cookie                                 | Signed (HS256, secret of 32+ characters), HttpOnly, Secure, SameSite=Lax, 7 days; signing out cancels it on the server                       | `netlify/tests/session.test.ts`                                   |
| CSRF                                           | POST, PATCH and DELETE need our own Origin, a JSON body and a size limit                                                                     | `netlify/lib/csrf.ts`                                             |
| No open redirect after sign-in                 | `?next=` must be one of our own pages                                                                                                        | `src/auth/auth.test.tsx`                                          |
| Safe errors and logs                           | Users see a friendly message; logs keep only a setting name, error type or Postgres code, never a value                                      | `netlify/tests/server-error-log.test.ts`                          |
| Payments are a sandbox                         | Test keys only (`sk_test_`); live events refused; no payments on production; webhook signature checked on the raw body; each event used once | `netlify/tests/stripe-webhook.test.ts`, `workflow-stripe.test.ts` |
| Analytics never sends health data              | Only after consent; a fixed list of events and properties (country codes and counts); no names, emails, rates or notes                       | `src/lib/analytics.test.ts`, `docs/analytics.md`                  |
| Security headers                               | X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, HSTS, and an enforced Content-Security-Policy                                 | `netlify/tests/security-headers.test.ts`                          |
| Dependencies                                   | `npm audit --omit=dev --audit-level=high` in CI; Dependabot weekly; actions pinned to commit SHAs                                            | `.github/workflows/ci-cd.yml`, `.github/dependabot.yml`           |
| Changes are reviewed                           | Ruleset on `main`, `test` and `dev`: pull request required, `quality` check must pass, no force-push or deletion                             | GitHub ruleset `protect-main-test-dev`                            |

## Security review (whole app, December 2026)

Run with the `security-reviewer` agent against the OWASP Top 10:2025. No
High-severity findings.

| Severity | Finding                                                                                                    | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medium   | No Content-Security-Policy header                                                                          | **Fixed.** `netlify.toml` sets an enforced `Content-Security-Policy`. It ran in report-only mode first, and was checked in Chrome with **no violations** on every public page, Turnstile (Cloudflare test key), the rendered Google sign-in button, and PostHog after consent. Not automated: the Google sign-in popup itself (needs a real account), checked by hand on the dev site. On production only, Netlify injects a "Powered by Netlify" badge (it can't be turned off on the free plan) whose inline script was blocked; its hash and `app.netlify.com` (for its form) are now allowed. If Netlify changes that script, production's console shows the new hash to put in `netlify.toml`. |
| Medium   | Every deploy secret was visible to the whole CI job, including `npm ci` install scripts                    | **Fixed.** Secrets are set only on the three steps that use them (check settings, migrate, deploy). A test keeps it that way.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Low      | GitHub Actions pinned to a moving tag (`@v7`)                                                              | **Fixed.** Pinned to full commit SHAs (Dependabot still updates them). A test checks every `uses:`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Low      | Any paid Checkout in the Stripe account with a user id in `client_reference_id` would grant Premium        | **Fixed.** `/api/checkout` sets `metadata.purpose = "premium"` and the webhook requires it. Tests cover a checkout without it and with another purpose.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Low      | Signing out only clears the cookie; a stolen session token stays valid for up to 7 days                    | **Fixed.** Each user has a `session_version`; every session token carries the version it was made with, `requireUser` refuses an out-of-date one, and signing out raises the version. So signing out cancels every copy of the old token, on any device. Tokens made before this change count as version 0, so nobody was signed out by it. Tested on a real database in `netlify/tests/session-revocation.test.ts`.                                                                                                                                                                                                                                                                                |
| Low      | The 200-saved-facts limit is a count followed by an insert, so parallel requests could go slightly past it | **Accepted.** The limit only stops a database from being filled by a script; a few extra rows do no harm. Fix if needed: count and insert in one transaction.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Low      | `/api/health` shows the environment name and build id                                                      | **Accepted, on purpose.** It is how we check which environment and which run is live after a deploy (see README). It shows no user data, secrets or connection details.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## Incident: webhook secret in `.env.example` (December 2026)

Commit `27ec6a8` (".agents", 13 December 2026) also changed `.env.example`
and put a Stripe **test-mode** webhook signing secret (`whsec_…`) in it. The
repository is public, so that value must be treated as known.

What it allowed: someone could sign fake Stripe webhooks for the dev or test
site, for example to give an account Premium. Test mode only: no real money,
and production has no payments.

Response:

- [x] 1. Replace the signing secret for the dev and test webhook endpoints in
      Stripe (test mode): new endpoints created and the old ones deleted on
      17 December 2026, so the leaked value no longer verifies anything.
- [x] 2. Save the new values as `STRIPE_WEBHOOK_SECRET` in the GitHub
      **development** and **staging** environments. (Local testing uses the secret printed by
      `stripe listen`, which was never exposed.)
- [x] 3. Re-run the latest dev and test deploys so the sites load the new value.
- [x] 4. Leave `STRIPE_WEBHOOK_SECRET=` empty in `.env.example`.

The old value stays in git history (rules forbid rewriting history with a
force-push), which is why rolling the secret is the fix.

**Lesson:** before committing, check `git diff --staged` for every file, not
only the ones you meant to change.
