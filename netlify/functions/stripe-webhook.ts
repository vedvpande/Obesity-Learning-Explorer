import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { stripeEvents, users } from '../../src/db/schema.ts'
import { getDb } from '../lib/db.ts'
import { error, json, methodNotAllowed, serverError } from '../lib/http.ts'
import {
  getStripe,
  paymentsEnabled,
  paymentsUnavailable,
  PREMIUM_PURPOSE,
  webhookSecret,
} from '../lib/stripe.ts'

// Stripe events are small; anything bigger is not from Stripe.
const MAX_BODY_BYTES = 256 * 1024

// The only fields we use from a completed Checkout Session.
const completedSession = z.object({
  client_reference_id: z.uuid(),
  mode: z.literal('payment'),
  payment_status: z.string(),
  // Only sessions created by /api/checkout carry this.
  metadata: z.object({ purpose: z.literal(PREMIUM_PURPOSE) }),
})

// POST /api/stripe-webhook  (called by Stripe, not by the browser)
// 1. Verify Stripe's signature on the RAW body             → 400 if not
// 2. Only checkout.session.completed, test mode, paid      → others: 200, ignored
// 3. Record the event id once; a repeated delivery          → 200, duplicate
// 4. Set the user's is_premium = true                       → 200
export default async function handler(req: Request) {
  if (!paymentsEnabled()) return paymentsUnavailable()
  if (req.method !== 'POST') return methodNotAllowed(['POST'])

  const signature = req.headers.get('stripe-signature')
  if (!signature) return error(400, 'Missing Stripe signature.')

  // The signature covers the exact bytes Stripe sent, so read the body as
  // raw text and never parse or re-serialise it before verifying.
  const rawBody = await req.text()
  if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
    return error(400, 'Request is too large.')
  }

  let stripe, secret
  try {
    stripe = getStripe()
    secret = webhookSecret()
  } catch (err) {
    return serverError('POST /api/stripe-webhook', err)
  }

  let event
  try {
    event = await stripe.webhooks.constructEventAsync(
      rawBody,
      signature,
      secret,
    )
  } catch {
    return error(400, 'Invalid Stripe signature.')
  }

  // Sandbox only: a live-mode event is never acted on.
  if (event.livemode) return error(400, 'Live-mode events are not accepted.')
  if (event.type !== 'checkout.session.completed') {
    return json({ received: true, ignored: event.type })
  }

  const session = completedSession.safeParse(event.data.object)
  if (!session.success || session.data.payment_status !== 'paid') {
    // Not one of our paid Premium checkouts: nothing to do, don't retry.
    return json({ received: true, ignored: 'not a paid Premium checkout' })
  }
  const userId = session.data.client_reference_id

  try {
    const db = getDb()
    // Claim the event. If it is already recorded, Stripe is re-sending it.
    const [claimed] = await db
      .insert(stripeEvents)
      .values({ id: event.id, type: event.type })
      .onConflictDoNothing()
      .returning({ id: stripeEvents.id })
    if (!claimed) return json({ received: true, duplicate: true })

    try {
      await db
        .update(users)
        .set({ isPremium: true })
        .where(eq(users.id, userId))
    } catch (err) {
      // Un-claim it, so Stripe's retry gets another chance.
      await db
        .delete(stripeEvents)
        .where(eq(stripeEvents.id, event.id))
        .catch(() => {})
      throw err
    }
    return json({ received: true })
  } catch (err) {
    return serverError('POST /api/stripe-webhook', err)
  }
}

export const config = { path: '/api/stripe-webhook' }
