# Analytics (PostHog)

We count a few simple actions to learn which parts of the site students
find useful. Privacy comes first: **nothing is recorded until the visitor
presses "Allow"**, and no event ever says who did it or contains health data.

Code: `src/lib/analytics.ts`. Consent banner: `src/components/ConsentBanner.tsx`.

## Events

These are the **only** events the site sends. A test
(`src/lib/analytics.test.ts`) fails if this table and the code disagree.

| Event               | Fires when                                             | Properties                                                         |
| ------------------- | ------------------------------------------------------ | ------------------------------------------------------------------ |
| `country_looked_up` | A country is chosen in the Explore dropdown            | `country`: 3-letter code, e.g. `"GBR"`                             |
| `fact_copied`       | "Copy" on Explore, or "Copy all" on My Report succeeds | `source`: `"explore"` or `"report"`; `fact_count`: how many copied |
| `fact_saved`        | A fact is saved to My Report                           | `country`: 3-letter code                                           |
| `fact_deleted`      | A saved fact is deleted                                | none                                                               |
| `note_edited`       | A note on a saved fact is changed                      | none (never the note text)                                         |
| `report_viewed`     | My Report finishes loading                             | `fact_count`: how many facts are saved                             |
| `rankings_sorted`   | A column header on Rankings is clicked                 | `sort_by`: column name; `direction`: `"ascending"`/`"descending"`  |
| `signed_in`         | Google sign-in succeeds                                | none                                                               |

Planned, once Stripe (#12) exists: `checkout_started`, `checkout_completed`
(properties: plan type only).

## Never sent

- Obesity rates or any other health number, and anything a user typed
  (notes, search text).
- Names, emails, Google ids or our internal user ids. We never call
  `identify()`, and `person_profiles: 'never'` keeps every event anonymous.
- Any event not in the table above. A `before_send` filter inside PostHog
  drops everything else (`$pageview`, `$autocapture`, `$opt_in`, …).

Every property is checked again at run time: a country must be 3 capital
letters, counts must be whole numbers, labels must be one of the listed
values. If anything is wrong, the event is dropped.

## Consent

- First visit: a banner asks "Help us improve the site?" with **No thanks**
  and **Allow**, equally easy to press.
- Before "Allow", `posthog-js` is not even downloaded, so no request can
  reach PostHog.
- The choice is kept in `localStorage` (`analytics-consent`). The footer
  link "Analytics choice: …" reopens the banner at any time.
- Choosing "No thanks" later stops capturing (`opt_out_capturing`) and
  forgets the anonymous id (`reset`).
- If `VITE_POSTHOG_KEY` is not set (tests, local without `.env`), there is
  no banner and nothing is ever sent.

## PostHog settings (in code)

Autocapture, pageviews, page-leave, session recording, heatmaps, dead and
rage clicks, exception and performance capture, surveys, web experiments,
product tours and conversations are all **off**. Text and inputs are masked
(`mask_all_text`, `maskAllInputs`). Remote config is disabled
(`advanced_disable_flags`), so the PostHog dashboard cannot switch any of
these back on. Storage is `localStorage` (no cookies).

## Settings

| Name                | Where                       | Value                                               |
| ------------------- | --------------------------- | --------------------------------------------------- |
| `VITE_POSTHOG_KEY`  | `.env` (local)              | public project key `phc_…`                          |
| `VITE_POSTHOG_HOST` | `.env` (local)              | `https://us.i.posthog.com`                          |
| `POSTHOG_KEY`       | GitHub environment variable | same key, passed to the build as `VITE_POSTHOG_KEY` |
| `POSTHOG_HOST`      | GitHub environment variable | same host                                           |

The project key is public by design (it ships in the browser code). Never
put a PostHog **personal API key** (`phx_…`) in a `VITE_` variable.

Recommended in PostHog → Settings → Project: turn on **Discard client IP
data**, so not even the visitor's IP address is stored.

## How to check

1. Open the site, press **Allow**, choose a country on Explore.
2. In PostHog → **Activity**, `country_looked_up` appears with
   `country: "GBR"` (and PostHog's standard browser properties such as
   `$browser` and `$current_url`).
3. In a private window, press **No thanks** (or nothing) and do the same:
   no event appears, and the browser's Network tab shows no request to
   `posthog.com`.
