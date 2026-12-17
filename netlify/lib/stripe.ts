import Stripe from 'stripe'
import { ConfigError } from './config.ts'
import { error } from './http.ts'

// Stripe is a SANDBOX for development and staging only. On production
// (APP_ENV=production) the payment endpoints do not exist: they answer 404
// before reading any Stripe setting.
export function paymentsEnabled(): boolean {
  return process.env.APP_ENV?.trim() !== 'production'
}

export function paymentsUnavailable(): Response {
  return error(404, 'Payments are not available on this site.')
}

// Stripe runs in its SANDBOX only. With anything other than a test key the
// server refuses to run, so no real money can ever be taken.
// Errors name the setting, never its value.
export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  if (!key) throw new ConfigError('STRIPE_SECRET_KEY')
  if (!key.startsWith('sk_test_')) {
    throw new ConfigError(
      'STRIPE_SECRET_KEY',
      'must be a Stripe TEST key (sk_test_...)',
    )
  }
  return new Stripe(key)
}

// Set on every Premium Checkout Session (metadata.purpose) and required by
// the webhook, so another payment in the same Stripe account never grants
// Premium.
export const PREMIUM_PURPOSE = 'premium'

// The price is server configuration: the browser never chooses it.
export function premiumPriceId(): string {
  const id = process.env.STRIPE_PRICE_ID?.trim()
  if (!id) throw new ConfigError('STRIPE_PRICE_ID')
  if (!/^price_[A-Za-z0-9]+$/.test(id)) {
    throw new ConfigError('STRIPE_PRICE_ID', 'must look like price_...')
  }
  return id
}

export function webhookSecret(): string {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
  if (!secret) throw new ConfigError('STRIPE_WEBHOOK_SECRET')
  if (!secret.startsWith('whsec_')) {
    throw new ConfigError('STRIPE_WEBHOOK_SECRET', 'must look like whsec_...')
  }
  return secret
}

// Where Stripe sends the student back to: our own site's address.
export function siteOrigin(req: Request): string {
  const appUrl = process.env.APP_URL?.trim()
  if (appUrl) {
    try {
      return new URL(appUrl).origin
    } catch {
      // a badly written APP_URL: fall back to the address of this request
    }
  }
  return new URL(req.url).origin
}
