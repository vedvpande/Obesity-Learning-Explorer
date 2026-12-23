import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../src/db/schema.ts'
import { checkMutation } from '../lib/csrf.ts'
import { getDb } from '../lib/db.ts'
import { error, methodNotAllowed, readJson, serverError } from '../lib/http.ts'
import { requireUser } from '../lib/requireUser.ts'
import {
  getStripe,
  paymentsEnabled,
  paymentsUnavailable,
  PREMIUM_PURPOSE,
  premiumPriceId,
  siteOrigin,
} from '../lib/stripe.ts'

// The body must be empty: the price, amount and user all come from the
// server. Anything the browser adds (e.g. a priceId) is refused.
const checkoutBody = z.object({}).strict()

// POST /api/checkout  {}
// Signed-in users only. Creates a test-mode Stripe Checkout Session for the
// Premium price and returns its URL. Card details go to Stripe, never here.
export default async function handler(req: Request) {
  if (!paymentsEnabled()) return paymentsUnavailable()
  if (req.method !== 'POST') return methodNotAllowed(['POST'])
  const blocked = checkMutation(req)
  if (blocked) return blocked

  const input = checkoutBody.safeParse(await readJson(req))
  if (!input.success) return error(400, 'Invalid request.')

  try {
    const auth = await requireUser(req)
    if (auth instanceof Response) return auth

    // Settings first: with a live key or no price, nothing is created.
    const stripe = getStripe()
    const price = premiumPriceId()
    const origin = siteOrigin(req)

    const [me] = await getDb()
      .select({ isPremium: users.isPremium })
      .from(users)
      .where(eq(users.id, auth.userId))
      .limit(1)
    if (me?.isPremium) return error(409, 'You already have Premium.')

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price, quantity: 1 }],
      // How the webhook knows whom to upgrade. Our id only, no email/name.
      client_reference_id: auth.userId,
      // Marks this as OUR Premium checkout. The webhook only upgrades a user
      // for sessions carrying it, not for any other payment in the account.
      metadata: { purpose: PREMIUM_PURPOSE },
      success_url: `${origin}/premium?checkout=success`,
      cancel_url: `${origin}/premium?checkout=cancelled`,
    })
    if (!session.url) return serverError('POST /api/checkout', 'no url')

    return new Response(JSON.stringify({ url: session.url }), {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-store',
      },
    })
  } catch (err) {
    return serverError('POST /api/checkout', err)
  }
}

export const config = { path: '/api/checkout' }
