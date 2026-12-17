# Payments (Stripe Checkout, sandbox only)

A one-time **$5 test-mode "Premium" upgrade**. It is a demo of payments for
this learning project: no real money is ever taken, and every feature stays
free for everyone.

**Where it exists:** your computer, the **dev** site and the **test** site.
**Production has no payments:** no Premium link, `/premium` says payments are
not available, and `/api/checkout` and `/api/stripe-webhook` answer `404`
before reading any Stripe setting. Production has no Stripe settings at all.

## How it works

```
Browser                    Our server                       Stripe
───────                    ──────────                       ──────
"Upgrade" ── POST /api/checkout {} ──▶ checks sign-in, test key,
                                      price from STRIPE_PRICE_ID
                                      ── create Checkout Session ──▶
           ◀──────── { url } ──────── (client_reference_id = user id)
go to url ───────────────────────────────────────────────────────▶ card form
                                                                  (4242…)
           ◀──────────── back to /premium?checkout=success ───────
                           POST /api/stripe-webhook ◀──── checkout.session.completed
                           verify signature (raw body),
                           record event id once,
                           users.is_premium = true
/premium polls /api/auth/me until isPremium is true → "Thank you!"
```

- **Card details never touch our server.** Stripe's hosted page collects them.
- **The browser never chooses the price, amount or user.** `/api/checkout`
  accepts only an empty JSON body (`{}`); anything else gets `400`.
- **Only Stripe can make someone Premium**, through a webhook with a valid
  signature over the **raw** request body. Unsigned, forged, re-signed or
  edited events get `400` and change nothing.
- **Only our Premium checkout counts.** `/api/checkout` sets
  `metadata.purpose = "premium"`; the webhook ignores any other paid
  session in the Stripe account.
- **Each event is handled once.** Its id goes into `stripe_events` first; a
  repeated delivery finds it there and does nothing.
- **Never on production:** `APP_ENV=production` turns both endpoints into
  `404`, and the production build (`VITE_APP_ENV=production`) hides Premium.
  The deploy workflow never gives the production job any Stripe setting, and
  a test (`netlify/tests/workflow-stripe.test.ts`) keeps it that way.
- **Sandbox only, three times over:**
  1. The functions refuse to run unless `STRIPE_SECRET_KEY` starts with `sk_test_`.
  2. The webhook refuses live-mode events.
  3. The deploy stops if a GitHub environment has a non-test key.

Code: `netlify/functions/checkout.ts`, `netlify/functions/stripe-webhook.ts`,
`netlify/lib/stripe.ts`, `src/pages/PremiumPage.tsx`.

## Settings

Set in the GitHub **development** and **staging** environments (and `.env`
locally). Not in production.

| Name                    | Kind                       | Value                                                                                                        |
| ----------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `STRIPE_SECRET_KEY`     | secret (GitHub + `.env`)   | `sk_test_…` (Developers → API keys)                                                                          |
| `STRIPE_WEBHOOK_SECRET` | secret (GitHub + `.env`)   | `whsec_…`. Locally: printed by `stripe listen`. Deployed: from that site's endpoint in Developers → Webhooks |
| `STRIPE_PRICE_ID`       | variable (GitHub + `.env`) | `price_1Ultw6PJSnhKIlS9DOUANjUr` ($5 one-time, test mode)                                                    |

The dev and test sites each need their **own** webhook endpoint in Stripe
(test mode): `https://dev--obesity-explorer-ved.netlify.app/api/stripe-webhook`
and `https://test--obesity-explorer-ved.netlify.app/api/stripe-webhook`, event
`checkout.session.completed`. Each signing secret goes into that GitHub
environment's `STRIPE_WEBHOOK_SECRET`. Both sites must not be behind Netlify
team login, or Stripe's calls are blocked.

## Test it locally

1. Terminal 1: `npm run dev` (site + functions on http://localhost:8888).
2. Terminal 2: `stripe listen --forward-to localhost:8888/api/stripe-webhook`.
   Its `whsec_…` must match `STRIPE_WEBHOOK_SECRET` in `.env`.
3. Sign in, open **Premium**, press **Upgrade to Premium ($5, test)**.
4. On Stripe's page, pay with `4242 4242 4242 4242`, any future expiry date,
   any 3-digit CVC, any name and postcode.
5. You return to `/premium`: "Thank you! You now have Premium.", and a
   **Premium** badge appears next to your name. Terminal 2 shows
   `checkout.session.completed` → `[200]`.

A fake webhook gets `400`:

```sh
curl -i -X POST localhost:8888/api/stripe-webhook \
  -H 'content-type: application/json' -H 'stripe-signature: t=1,v1=fake' \
  -d '{"type":"checkout.session.completed"}'
```
