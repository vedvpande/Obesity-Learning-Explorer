# Obesity Learning Explorer

[![CI-CD](https://github.com/vedvpande/Obesity-Learning-Explorer/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/vedvpande/Obesity-Learning-Explorer/actions/workflows/ci-cd.yml)

A learning project for students: look up, compare and understand adult obesity trends by country, and copy facts with their source. For education only; it does not diagnose or give medical advice, and it never stores real patient or health data.

**Live site:** https://obesity-explorer-ved.netlify.app

## What it is

Students researching obesity for school struggle to find clear, trustworthy statistics: official data is buried in long reports, and quick searches give numbers with no source. This site keeps one public dataset in one place and helps students quote it correctly.

| Page         | What a student can do                                                                                                                   |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**     | See every country's 1990 and 2022 rates on one chart, and the largest increases                                                         |
| **Explore**  | Look up a country, copy its rate as a citation, see its trend from 1990 to 2022, and compare it with a second country (chart and table) |
| **Rankings** | Sort every country by its 1990 rate, its 2022 rate, or the change                                                                       |
| **Learn**    | Read what an "obesity rate" measures, common causes, and how to cite                                                                    |
| **My Report** | After signing in with Google, save facts with a short note and copy all citations at once                                              |

The data is the share of **adults (18+) with obesity**, 1990–2022, for **199 countries**, from [Our World in Data, "Obesity in adults"](https://ourworldindata.org/obesity) (WHO data). The product brief is in [docs/brief.md](docs/brief.md).

## Screenshots

Taken from the live site.

| Home                                     | Explore: compare two countries                                |
| ---------------------------------------- | ------------------------------------------------------------- |
| ![Home page](docs/screenshots/home.png) | ![Explore page](docs/screenshots/explore-compare.png)          |

![Rankings page](docs/screenshots/rankings.png)

## Architecture

```text
 Browser (React + Vite + TypeScript + Tailwind)
   │  pages: Home · Explore · Rankings · Learn · About · Login · My Report · Premium
   │  fetch /api/*  (session = HttpOnly cookie, never readable by JavaScript)
   ▼
 Netlify Functions v2  (netlify/functions, one file per route)
   │  every route: Zod-validated input → requireUser (if private) → Drizzle query
   │
   ├──▶ Neon Postgres (Drizzle ORM; schema in src/db/schema.ts, migrations in drizzle/)
   ├──▶ Google (verify the sign-in ID token)      ├──▶ Cloudflare Turnstile (bot check)
   └──◀ Stripe (test-mode webhook → Premium)      Browser ──▶ PostHog (only after consent)
```

| Route                     | Access    | Purpose                                                  |
| ------------------------- | --------- | -------------------------------------------------------- |
| `GET /api/health`         | public    | Is the API up, and can it reach the database?            |
| `GET /api/countries`      | public    | Every country                                            |
| `GET /api/rates?country=` | public    | One country's rate for every year 1990–2022              |
| `GET /api/rankings`       | public    | Every country's 1990 and 2022 rates                      |
| `POST /api/auth/google`   | public    | Turnstile + Google token → session cookie                |
| `GET /api/auth/me`        | signed in | Your name, email and Premium status                      |
| `POST /api/auth/logout`   | signed in | Clear the session cookie                                 |
| `/api/saved-facts`        | signed in | List, save, edit and delete **your own** facts           |
| `POST /api/checkout`      | signed in | Stripe test checkout (not on production)                 |
| `POST /api/stripe-webhook` | Stripe   | Signed payment notice → Premium (not on production)      |

**Database tables:** `countries`, `obesity_rates` (public data), `users` (Google id, name, email, Premium flag), `saved_facts` (each row belongs to one user), `stripe_events` (webhooks already handled). Details: [docs/data-model.md](docs/data-model.md).

**Code layout:** `src/pages` (one file per screen), `src/layouts` (public, sign-in and signed-in frames), `src/components` (chart, fact card, shared UI), `src/lib` (pure, tested logic), `netlify/functions` (API), `netlify/lib` (session, CSRF, validation, Stripe), `netlify/tests` (API tests).

More: [security](docs/security.md) · [analytics](docs/analytics.md) · [payments](docs/payments.md) · [sign-in plan](docs/auth-plan.md).

## How to run it locally

You need **Node 24** and a **Neon Postgres** database (the free tier is fine). Google sign-in and Turnstile need their own (free) keys; the public pages work without them.

```bash
git clone https://github.com/vedvpande/Obesity-Learning-Explorer.git
cd Obesity-Learning-Explorer
npm ci
cp .env.example .env      # then fill in the values (see below); never commit .env
npm run db:migrate        # create the tables
npm run db:seed           # load data/obesity_countries.csv (safe to run again)
npm run dev               # site + API at http://localhost:8888
```

| Command                                    | What it does                                            |
| ------------------------------------------ | ------------------------------------------------------- |
| `npm run dev`                              | Netlify dev: site + `/api` at http://localhost:8888     |
| `npm run dev:vite`                         | Site only at http://localhost:5173 (no `/api`)          |
| `npm test`                                 | All tests (Vitest)                                      |
| `npm run lint` · `typecheck` · `format:check` | The same checks CI runs                              |
| `npm run build`                            | Production build into `dist/`                           |
| `npm run db:generate`                      | Make a migration after changing `src/db/schema.ts`      |

## Environment variables

Names only: real values live in your local `.env` and in GitHub environment secrets/variables, never in the code. `VITE_` values are built into the website, so they must never be secret.

| Name                                         | Kind     | Used for                                                              |
| -------------------------------------------- | -------- | --------------------------------------------------------------------- |
| `DATABASE_URL`                               | secret   | Neon Postgres connection                                              |
| `SESSION_SECRET`                             | secret   | Signs the session cookie (at least 32 characters)                     |
| `TURNSTILE_SECRET_KEY`                       | secret   | Server-side Turnstile check                                           |
| `STRIPE_SECRET_KEY`                          | secret   | Stripe **test** key (`sk_test_…`); not set on production              |
| `STRIPE_WEBHOOK_SECRET`                      | secret   | Verifies Stripe webhooks (`whsec_…`); not set on production           |
| `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID`      | secret   | CI only: deploys to Netlify                                           |
| `APP_ENV`                                    | variable | `local`, `development`, `staging` or `production`                     |
| `APP_URL`                                    | variable | The site's own address (allowed Origin for CSRF checks)               |
| `GOOGLE_CLIENT_ID`                           | variable | Google sign-in (the server checks tokens were made for it)            |
| `STRIPE_PRICE_ID`                            | variable | The $5 test Premium price; not set on production                      |
| `VITE_APP_ENV`                               | public   | Hides Premium on production                                           |
| `VITE_GOOGLE_CLIENT_ID`                      | public   | Google sign-in button                                                 |
| `VITE_TURNSTILE_SITE_KEY`                    | public   | Turnstile widget                                                      |
| `VITE_POSTHOG_KEY`, `VITE_POSTHOG_HOST`      | public   | Analytics, only after the visitor allows it                          |

In CI the `VITE_` values come from the GitHub variables without the prefix (`APP_ENV`, `GOOGLE_CLIENT_ID`, `TURNSTILE_SITE_KEY`, `POSTHOG_KEY`, `POSTHOG_HOST`).

## Known limits

- **Adults only, countries only.** Ages 18+, 1990–2022, 199 countries. No children's data (measured differently), no regions, no maps, and no years after 2022.
- **The data is a snapshot.** It is loaded from `data/obesity_countries.csv` by `npm run db:seed`, not fetched live, so it only changes when the file is updated and seeded again.
- **Compare up to two countries** on Explore. Rankings shows all of them, but only for 1990 and 2022.
- **Rates are rounded to one decimal place** on screen and in citations; saved facts keep the full value.
- **Sign-in is Google only.** Sessions last 7 days, and signing out clears the cookie but does not cancel a copied session token on the server (see [docs/security.md](docs/security.md)).
- **My Report holds up to 200 facts**, with notes up to 280 characters.
- **Premium is a demo.** Stripe test mode only, on dev and staging; production has no payments, and every feature is free.
- **A strict Content-Security-Policy is enforced.** A new third-party script or service must be added to it in `netlify.toml`, or the browser blocks it (see [docs/security.md](docs/security.md)).
- **Not medical advice.** No BMI calculator, no personal health data, and no diet or weight-loss advice, by design.
- **Deploys use Netlify credits.** When they run out, deploys stop until credits are added (the live site keeps the last release).

## How we ship

1. **Branch:** every change starts on a `feature/<name>` branch made from `dev`.
2. **Pull request into `dev`:** the `quality` check runs format, lint, typecheck, tests, build and `npm audit`. It must pass before merging; direct pushes to `dev`, `test` and `main` are blocked by a ruleset.
3. **Promote:** merge `dev` → `test`, check staging, then `test` → `main`.
4. **Deploy:** after each merge, GitHub Actions deploys to Netlify automatically:

| Branch | Environment | Address                                        |
| ------ | ----------- | ---------------------------------------------- |
| `dev`  | development | https://dev--obesity-explorer-ved.netlify.app  |
| `test` | staging     | https://test--obesity-explorer-ved.netlify.app |
| `main` | production  | https://obesity-explorer-ved.netlify.app       |

Check a deploy at `/api/health` on any address. It answers `{"status":"ok","env":"<environment>","database":true,"build":"<run id>"}`.

Production deploys use Netlify credits, so we merge to `main` at most twice a week. Secrets live only in GitHub environment secrets, never in the code.
