# Data model

Neon Postgres, managed with Drizzle ORM. The schema lives in `src/db/schema.ts`; migrations are in `drizzle/` and run automatically in the pipeline (`npm run db:migrate`) before every deploy.

```
users ──< saved_facts >── countries ──< obesity_rates
  one user has many saved facts      one country has many yearly rates

stripe_events   (stands alone: webhook events already handled)
```

## Environments

| Git branch           | GitHub environment | Neon branch   | Data                                                        |
| -------------------- | ------------------ | ------------- | ----------------------------------------------------------- |
| your computer, `dev` | development        | `development` | Countries, rates, and users who signed in on dev or locally |
| `test`               | staging            | `staging`     | Countries, rates, and users who signed in on the test site  |
| `main`               | production         | `production`  | Countries, rates, and users who signed in on the live site  |

`DATABASE_URL` (pooled connection) is set in `.env` locally and as a secret in each GitHub environment. It is never committed or logged.

## Tables

### `countries` (public reference data)

| Column       | Type          | Required | Notes                           |
| ------------ | ------------- | -------- | ------------------------------- |
| `code`       | `char(3)`     | yes      | **Primary key**, e.g. `GBR`     |
| `name`       | `text`        | yes      | e.g. "United Kingdom"           |
| `created_at` | `timestamptz` | yes      | default now                     |
| `updated_at` | `timestamptz` | yes      | default now, updated by the app |

- **`code` as the primary key:** it is already unique and is what URLs use (`?country=GBR`), so no extra id is needed.
- **No `user_id`:** everyone reads the same countries.

### `obesity_rates` (public reference data)

| Column                     | Type          | Required | Notes                                             |
| -------------------------- | ------------- | -------- | ------------------------------------------------- |
| `country_code`             | `char(3)`     | yes      | **Foreign key** → `countries.code`                |
| `year`                     | `smallint`    | yes      | check: 1990–2022                                  |
| `rate_percent`             | `numeric`     | yes      | check: 0–100                                      |
| `source`                   | `text`        | yes      | Our World in Data, "Obesity in adults" (WHO data) |
| `created_at`, `updated_at` | `timestamptz` | yes      |                                                   |

**Primary key:** (`country_code`, `year`). **Index:** `year`.

- **Composite primary key:** one rate per country per year, so loading the data twice can never create duplicates.
- **`numeric`, not rounded:** stores the exact value from the data file, so the screen matches the file (the brief's accuracy test).
- **Checks in the database:** impossible years or rates are refused even if the app had a bug.
- **Index on `year`:** Rankings reads every country for 1990 and 2022.

### `users` (one row per signed-in student)

| Column                     | Type          | Required | Notes                                       |
| -------------------------- | ------------- | -------- | ------------------------------------------- |
| `id`                       | `uuid`        | yes      | **Primary key**, random                     |
| `google_sub`               | `text`        | yes      | **Unique**, Google's permanent account id   |
| `email`                    | `text`        | yes      | from Google                                 |
| `name`                     | `text`        | no       | from Google, may be missing                 |
| `is_premium`               | `boolean`     | yes      | default `false`; set by the Stripe webhook  |
| `session_version`          | `integer`     | yes      | default `0`; goes up by 1 on every sign-out |
| `created_at`, `updated_at` | `timestamptz` | yes      |                                             |

- **Random `uuid`:** does not reveal how many users exist.
- **`google_sub` is the identity:** email addresses can change, `sub` never does.
- **`session_version` cancels old sessions:** each session token holds the version it was made with, and an out-of-date token is refused, so signing out ends the session everywhere.
- **Nothing else is stored about a person:** no health, age, school or location data.

### `saved_facts` (My Report, owned by a user)

| Column                     | Type          | Required | Notes                                               |
| -------------------------- | ------------- | -------- | --------------------------------------------------- |
| `id`                       | `uuid`        | yes      | **Primary key**                                     |
| `user_id`                  | `uuid`        | yes      | **Foreign key** → `users.id`, **on delete cascade** |
| `country_code`             | `char(3)`     | yes      | **Foreign key** → `countries.code`                  |
| `year`                     | `smallint`    | yes      | check: 1990–2022                                    |
| `rate_percent`             | `numeric`     | yes      | copied when saved                                   |
| `source`                   | `text`        | yes      | copied when saved                                   |
| `note`                     | `text`        | yes      | default `''`, check: at most 280 characters         |
| `created_at`, `updated_at` | `timestamptz` | yes      |                                                     |

**Index:** (`user_id`, `created_at` descending).

- **`user_id` on every row:** every query filters on it, so a student only ever sees and changes their own facts (another user's id answers 404).
- **Cascade delete:** deleting an account removes all of that student's saved facts.
- **Rate and source copied by the server:** a citation never changes later, and the browser cannot send a made-up number.
- **Note limit in the database too:** 280 characters, matching the form and the Zod check.
- **Index:** matches the one query My Report runs: this user's facts, newest first.
- **At most 200 facts per user** (checked by the API), so the database cannot be filled by scripted requests.

### `stripe_events` (webhook events already handled)

| Column       | Type          | Required | Notes                                          |
| ------------ | ------------- | -------- | ---------------------------------------------- |
| `id`         | `text`        | yes      | **Primary key**, Stripe's event id (`evt_...`) |
| `type`       | `text`        | yes      | e.g. `checkout.session.completed`              |
| `created_at` | `timestamptz` | yes      | when we handled it                             |

- **Idempotency:** the webhook inserts the event id first. If it is already there, Stripe is re-sending the same event and nothing happens again.
- **No payment details:** no card, amount or email. Stripe keeps those.

## Not stored in the database

| What                          | Where instead                   | Why                           |
| ----------------------------- | ------------------------------- | ----------------------------- |
| Sign-in sessions              | Signed HttpOnly cookie (7 days) | Nothing to clean up           |
| Analytics                     | PostHog                         | Counts only, nothing personal |
| Payments and card details     | Stripe (test mode)              | Stripe keeps payment records  |
| Health details (BMI, weight…) | **Nowhere, ever**               | Out of scope by design        |

## Loading data

`npm run db:seed` loads `data/obesity_countries.csv` (199 countries, 1990–2022, 6,567 rates; rows without a 3-letter country code are skipped). It is safe to run again: rows are updated, never duplicated. It never creates users.

## How users are created

Only by signing in with Google (`POST /api/auth/google`): after Turnstile and the Google ID token are checked on the server, the user is found or created by `google_sub`, and their name and email are updated. Every protected API call uses `requireUser()`, which reads the signed session cookie and checks the user still exists.
