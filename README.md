# Obesity Learning Explorer

[![CI-CD](https://github.com/vedvpande/Obesity-Learning-Explorer/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/vedvpande/Obesity-Learning-Explorer/actions/workflows/ci-cd.yml)

A website where students look up, compare and cite adult obesity rates by country, with the source attached to every number.

> **For education only.** The site does not diagnose or give medical advice, and it never stores real patient or personal health data. Every page shows a disclaimer.

## What it does and who it is for

Students researching obesity for school struggle to find clear, trustworthy statistics. Official data is buried in long reports, and quick searches give numbers with no source. This site keeps one public dataset in one place and helps students quote it correctly.

**Who it is for:** secondary-school students writing a report, such as Priya, 15, a Year 10 student who needs her country's rate, how it changed since 1990, and a comparison with another country, all with a source she can cite (see the [product brief](docs/brief.md)).

| Page          | What a student can do                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Home**      | See every country's 1990 and 2022 rates on one chart, and the largest increases since 1990                                       |
| **Explore**   | Pick a country, copy its rate as a ready-made citation, see its trend 1990–2022, and compare it with a second country            |
| **Rankings**  | Sort every country by name, 1990 rate, 2022 rate or change (percentage points)                                                   |
| **Learn**     | Read what an "obesity rate" measures, common causes, and how to cite                                                             |
| **About**     | The data source, its limits and the disclaimer                                                                                   |
| **Licenses**  | The license for the data, the fonts, and the music and sound in the video tour                                                   |
| **My Report** | After signing in with Google: save facts with a short note, and copy all citations at once                                       |
| **Premium**   | A one-time $5 **test-mode** upgrade (Stripe sandbox) that only supports the project; every feature stays free. Not on production |

**The data:** the share of adults (18+) with obesity, 1990–2022, for 199 countries, from [Our World in Data, "Obesity in adults"](https://ourworldindata.org/obesity) (WHO data). It is loaded from [`data/obesity_countries.csv`](data/obesity_countries.csv).

## Screenshots

Taken from the production site.

| Home                                    | Explore: comparing two countries                      |
| --------------------------------------- | ----------------------------------------------------- |
| ![Home page](docs/screenshots/home.png) | ![Explore page](docs/screenshots/explore-compare.png) |

![Rankings page](docs/screenshots/rankings.png)

<!-- TODO: add a phone-sized screenshot (headless Chrome could not render below about 500px wide) and one of My Report. -->

## Promo video

A 30-second tour of the site in two cuts. It has original music, captions built into the picture (so they show in any player), and no narration. It is also on the home page, in "See it in action".

| Widescreen (16:9), 1920×1080 | Vertical (9:16), 1080×1920 |
| --- | --- |
| <a href="https://obesity-explorer-ved.netlify.app/media/promo-16x9.mp4"><img src="public/media/poster-16x9.jpg" alt="Widescreen promo video poster: play the video" width="480"></a> | <a href="https://obesity-explorer-ved.netlify.app/media/promo-9x16.mp4"><img src="public/media/poster-9x16.jpg" alt="Vertical promo video poster: play the video" width="152"></a> |
| [▶ Play](https://obesity-explorer-ved.netlify.app/media/promo-16x9.mp4) · [File on GitHub](public/media/promo-16x9.mp4) | [▶ Play](https://obesity-explorer-ved.netlify.app/media/promo-9x16.mp4) · [File on GitHub](public/media/promo-9x16.mp4) |

Captions: [`promo-captions.vtt`](public/media/promo-captions.vtt). The pipeline that builds the videos is in [`marketing/ad/`](marketing/ad/README.md), and its credits are in [`marketing/ad/LICENSES.md`](marketing/ad/LICENSES.md).

## Production URL

**https://obesity-explorer-ved.netlify.app**

| Branch | Environment | Address                                        | Payments         |
| ------ | ----------- | ---------------------------------------------- | ---------------- |
| `main` | production  | https://obesity-explorer-ved.netlify.app       | off              |
| `test` | staging     | https://test--obesity-explorer-ved.netlify.app | Stripe test mode |
| `dev`  | development | https://dev--obesity-explorer-ved.netlify.app  | Stripe test mode |

To check that a site is up, open `/api/health` on it. It answers `{"status":"ok","env":"<environment>","database":true,"build":"<run id>"}`.

## Architecture

```text
  Browser: React single-page app (src/)
    │  pages: Home · Explore · Rankings · Learn · About · Licenses · Login · My Report · Premium
    │  calls /api/* on the same site; the session is an HttpOnly cookie
    ▼
  Netlify Functions v2 (netlify/functions, one file per /api route)
    │  each route: check the request (Zod) → check the user (if private) → Drizzle query
    │
    ├──▶ Neon Postgres       countries, obesity_rates, users, saved_facts, stripe_events
    ├──▶ Google              checks the sign-in token
    ├──▶ Cloudflare          Turnstile bot check at sign-in
    └──◀ Stripe (test mode)  signed webhook marks a user as Premium (dev and staging only)

  Browser ──▶ PostHog analytics, only after the visitor clicks "Allow"
```

| Route                      | Who can call it | Purpose                                                      |
| -------------------------- | --------------- | ------------------------------------------------------------ |
| `GET /api/health`          | anyone          | Is the API up, and can it reach the database?                |
| `GET /api/countries`       | anyone          | Every country                                                |
| `GET /api/rates?country=`  | anyone          | One country's rate for every year 1990–2022                  |
| `GET /api/rankings`        | anyone          | Every country's 1990 and 2022 rates                          |
| `POST /api/auth/google`    | anyone          | Turnstile + Google token → session cookie                    |
| `GET /api/auth/me`         | anyone          | Your name, email and Premium status, or `null` if signed out |
| `POST /api/auth/logout`    | anyone          | Ends the session on the server and clears the cookie         |
| `/api/saved-facts`         | signed in       | List, save, edit and delete **your own** saved facts         |
| `POST /api/checkout`       | signed in       | Starts a Stripe test checkout (404 on production)            |
| `POST /api/stripe-webhook` | Stripe          | Signed payment notice → Premium (404 on production)          |

The tables are described in [docs/data-model.md](docs/data-model.md).

**Where the code lives:**

- `src/pages`: one file per screen
- `src/layouts`: the public, sign-in and signed-in page frames
- `src/components`: charts, fact cards and shared UI
- `src/lib`: small, tested logic (formatting, sorting, citations, analytics)
- `src/db/schema.ts`: the database tables
- `netlify/functions`: the API
- `netlify/lib`: session, CSRF, validation and Stripe helpers
- `netlify/tests`: API and configuration tests
- `drizzle/`: database migrations
- `scripts/seed.ts`: loads the CSV into the database

## Tech stack

| Area           | Tools                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------- |
| Frontend       | React 19, React Router 8, TypeScript (strict), Vite 8, Tailwind CSS 4                     |
| Fonts          | Inter and Source Serif 4, self-hosted through Fontsource                                  |
| Backend        | Netlify Functions v2 (TypeScript), routed with `config.path` under `/api/*`               |
| Database       | Neon Postgres, Drizzle ORM and drizzle-kit migrations                                     |
| Validation     | Zod 4 on every API input                                                                  |
| Sign-in        | Google Identity Services, `google-auth-library` on the server, `jose` for the session     |
| Bot protection | Cloudflare Turnstile, checked on the server                                               |
| Payments       | Stripe, test mode only                                                                    |
| Analytics      | PostHog (`posthog-js`), loaded only after consent                                         |
| Testing        | Vitest, Testing Library, jsdom, PGlite (an in-memory Postgres for API tests)              |
| Code quality   | ESLint, Prettier, `tsc --noEmit`, `npm audit`                                             |
| CI/CD          | GitHub Actions → Netlify CLI deploy                                                       |
| Promo video    | `marketing/ad/`: `puppeteer-core` (its only package) and FFmpeg; MP4s stored with Git LFS |

## How to run it locally

**You need:**

- [Git LFS](https://git-lfs.com), for the promo videos in `public/media/`. Install it, then run `git lfs install` once, before you clone. Without it you get small text files in place of the MP4s.
- Node 24. CI uses Node 24; `package.json` does not pin a version. <!-- TODO: confirm Node 24 is the version you want to require. -->
- A Neon Postgres database (the free tier is fine).
- Google sign-in and Turnstile keys, only if you want to sign in locally. The public pages work without them.

```bash
git clone https://github.com/vedvpande/Obesity-Learning-Explorer.git
cd Obesity-Learning-Explorer
npm ci
cp .env.example .env      # fill in your own values; never commit .env
npm run db:migrate        # create the tables
npm run db:seed           # load data/obesity_countries.csv (safe to run again)
npm run dev               # site + API at http://localhost:8888
```

| Command                                       | What it does                                        |
| --------------------------------------------- | --------------------------------------------------- |
| `npm run dev`                                 | Netlify dev: site + `/api` at http://localhost:8888 |
| `npm run dev:vite`                            | Site only at http://localhost:5173 (`/api` needs `npm run dev` running) |
| `npm test`                                    | All tests (Vitest); no database needed              |
| `npm run lint` · `typecheck` · `format:check` | The same checks CI runs                             |
| `npm run format`                              | Format every file with Prettier                     |
| `npm run build`                               | Type-check and build into `dist/`                   |
| `npm run db:generate`                         | Make a migration after changing `src/db/schema.ts`  |

While `npm run dev` runs, http://localhost:5173 works too: Vite passes `/api` on to port 8888 ([scripts/vite-api-proxy.ts](scripts/vite-api-proxy.ts)).

Set `APP_ENV=local` in `.env`: the session cookie then works on plain `http://localhost`, because it drops the `Secure` flag.

## Environment variables

**Names only.** Real values live in your local `.env`, which git ignores, and in GitHub environment secrets and variables. `VITE_` values are built into the website that visitors download, so they must never be secret.

<!-- TODO: these names match every process.env / import.meta.env in the code and the CI workflow. Claude Code is not allowed to open .env.example, so check its names match this table. -->

| Name                                    | Kind     | Used for                                                            |
| --------------------------------------- | -------- | ------------------------------------------------------------------- |
| `DATABASE_URL`                          | secret   | Neon Postgres connection                                            |
| `SESSION_SECRET`                        | secret   | Signs the session cookie (at least 32 characters)                   |
| `TURNSTILE_SECRET_KEY`                  | secret   | Server-side Turnstile check                                         |
| `STRIPE_SECRET_KEY`                     | secret   | Stripe **test** key (`sk_test_…`); not set on production            |
| `STRIPE_WEBHOOK_SECRET`                 | secret   | Checks that webhooks really come from Stripe; not set on production |
| `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID` | secret   | CI only: deploy to Netlify                                          |
| `APP_ENV`                               | variable | `local`, `development`, `staging` or `production`                   |
| `APP_URL`                               | variable | The site's own address (the allowed Origin for CSRF checks)         |
| `GOOGLE_CLIENT_ID`                      | variable | Google sign-in (the server checks each token was made for this id)  |
| `STRIPE_PRICE_ID`                       | variable | The $5 test Premium price; not set on production                    |
| `VITE_APP_ENV`                          | public   | Hides Premium on production                                         |
| `VITE_GOOGLE_CLIENT_ID`                 | public   | Google sign-in button                                               |
| `VITE_TURNSTILE_SITE_KEY`               | public   | Turnstile widget                                                    |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST` | public   | Analytics, only after the visitor allows it                         |

In CI, the `VITE_` values come from GitHub variables without the prefix: `APP_ENV`, `GOOGLE_CLIENT_ID`, `TURNSTILE_SITE_KEY`, `POSTHOG_KEY` and `POSTHOG_HOST`.

## How we ship

`feature/<short-name>` → pull request into `dev` → `test` (staging) → `main` (production).

- **Small branches:** one change per `feature/` branch. Nobody pushes straight to `dev`, `test` or `main`.
- **Checks first:** every pull request must pass format check, lint, typecheck, tests, build and a security audit before it can merge. The badge at the top shows the latest result on `main`.
- **Look before promoting:** each merge deploys that branch's site, so a change is checked on dev and on staging before it reaches production.
- **Release with care:** each production deploy costs Netlify credits, so we release to `main` only when a change is ready for users.

The details are in [How deployment works](#how-deployment-works).

## How deployment works

Every change goes through a pull request. Direct pushes to `dev`, `test` and `main` are blocked by the GitHub ruleset `protect-main-test-dev`.

1. **Branch:** start a `feature/<short-name>` branch from `dev`.
2. **Pull request into `dev`:** the `quality` job in [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs format check, lint, typecheck, tests, build and `npm audit --omit=dev --audit-level=high`. It must pass before merging.
3. **Promote:** merge `dev` → `test`, check staging, then `test` → `main`.
4. **Deploy:** each merge into `dev`, `test` or `main` runs the `deploy` job in the matching GitHub environment (development, staging or production). That job:
   1. checks every required setting is present, that `SESSION_SECRET` is long enough, and that the Stripe key is a test key
   2. runs the database migrations
   3. builds the site, then checks that the videos are real MP4s and not Git LFS pointers (the job's checkout uses `lfs: true`)
   4. stamps the functions with the run id, which `/api/health` shows as `build`
   5. deploys with the Netlify CLI: `--prod` for `main`, and the `dev` or `test` alias otherwise

   Each secret is given only to the step that needs it. Stripe settings are never sent to production.

## Security measures

The full checklist, review findings and one incident are in [docs/security.md](docs/security.md). In short:

- **No secrets in the repo.**
  - `.env` files are git-ignored.
  - Deploys read GitHub environment secrets.
  - Claude Code is not allowed to read `.env`, `.env.*` or `*.pem` files ([`.claude/settings.json`](.claude/settings.json)).
- **Every API input is checked with Zod**, and unknown fields are refused.
- **Each user only ever sees their own rows.** Every saved-facts query filters on the signed-in user's id, and a two-account test proves it ([`netlify/tests/two-users.test.ts`](netlify/tests/two-users.test.ts)).
- **No SQL built from strings.** Only the Drizzle query builder is used.
- **Sign-in is checked on the server.**
  - Turnstile is checked first, then the Google ID token (it must be made for our client id, with a verified email).
  - The session is a signed HS256 cookie: HttpOnly, Secure and SameSite=Lax, lasting 7 days.
  - Signing out ends the session on the server too: it raises the user's `session_version`, so every copy of the old token stops working.
- **CSRF protection.** POST, PATCH and DELETE need our own Origin, a JSON body and a size limit.
- **Safe errors.** Users see a friendly message. Logs keep only a setting name, error type or Postgres error code, never a value.
- **Payments are a sandbox.**
  - Only `sk_test_` keys are accepted, and live-mode events are refused.
  - The webhook signature is checked on the raw body, and each event is used only once.
  - Production has no payments.
- **Analytics never sends health data.** It runs only after consent, sends a fixed list of anonymous events, and never sends names, emails, rates or notes ([docs/analytics.md](docs/analytics.md)).
- **Security headers** in [`netlify.toml`](netlify.toml): an enforced Content-Security-Policy, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy and Cross-Origin-Opener-Policy. A test checks each one.
- **Dependencies.** `npm audit` runs in CI, Dependabot checks weekly, and GitHub Actions are pinned to commit SHAs.

## Known limitations

- **Adults and countries only.** Ages 18+, 1990–2022, 199 countries. There is no children's data (it is measured differently), no regions, no maps, and no years after 2022.
- **The data is a snapshot.** It comes from the CSV through `npm run db:seed`, not live, so it only changes when the file is updated and seeded again.
- **Two countries at most** on the Explore comparison. Rankings shows every country, but only for 1990 and 2022.
- **Rates are rounded to one decimal place** on screen and in citations.
- **Google is the only way to sign in.** Signing out signs you out on every device, because it cancels all your sessions at once.
- **My Report holds up to 200 facts**, with notes of up to 280 characters.
- **Premium is a demo.** Stripe test mode only, on dev and staging. Production has no payments, and every feature is free.
- **The Content-Security-Policy is strict.** A new third-party script or service must be added to it in `netlify.toml`, or the browser blocks it.
- **"Powered by Netlify" badge on production.** The free Netlify plan adds it and it can't be turned off.
- **Deploys use Netlify credits.** When they run out, deploys stop until credits are added; the live site keeps the last release.
- **Not medical advice, by design.** There is no BMI calculator, no personal health data, and no diet or weight-loss advice.

## How I used Claude Code

I built this app with [Claude Code](https://claude.com/claude-code) as a pair programmer, working in small steps: explore → plan → code → verify → commit.

- **Project memory.** [`CLAUDE.md`](CLAUDE.md) gives Claude Code the product, the stack, the commands and the rules it must always follow. For example: never read or commit secrets, validate every API input with Zod, only return the signed-in user's rows, write tests for every change, and never push directly to `dev`, `test` or `main`.
- **Guard rails.** [`.claude/settings.json`](.claude/settings.json) stops Claude Code from reading `.env`, `.env.*` and `*.pem` files.
- **Custom subagents** in [`.claude/agents/`](.claude/agents):
  - `product-manager` turns a feature idea into user stories and acceptance criteria
  - `qa-tester` writes and runs tests, including edge cases
  - `code-reviewer` reviews a pull request against `CLAUDE.md`
  - `security-reviewer` checks changes against the OWASP Top 10:2025

  The security review in [docs/security.md](docs/security.md) was run with `security-reviewer`.
  <!-- TODO: say where you used product-manager, qa-tester and code-reviewer. Git history mentions each only once, so I couldn't confirm. Were the user stories in docs/issues/ written with product-manager? -->
- **Planning.** Each feature has an issue in [`docs/issues/`](docs/issues) with user stories, a build order and acceptance details.
- **Commits and pull requests.** 69 of the 96 non-merge commits are co-authored by Claude Code. Every change went through a feature branch and a pull request with CI checks.
- **Checking its work.** Claude Code ran lint, typecheck, tests and build before each pull request. It also checked deployed sites directly, for example `/api/health`, Content-Security-Policy errors in Chrome, and Lighthouse findings.
- **Stripe agent skills.** The [`.agents/skills/`](.agents/skills) folder holds Stripe agent skills. <!-- TODO: say where these came from and whether you used them. -->
- **What I learned.**
  - A commit that was about something else (`27ec6a8`, adding `.agents`) also put a Stripe test webhook secret into `.env.example`, and it went unnoticed in review. I rotated the secret and recorded it as an incident in [docs/security.md](docs/security.md).
  - The lesson: read `git diff --staged` for every file before committing, whether you or an AI wrote the change.
  <!-- TODO: if Claude Code reviewed PR #125 and missed it, you may want to say so here. -->

<!-- TODO: add your own reflection here: what Claude Code was most useful for, and where you had to correct it. -->
