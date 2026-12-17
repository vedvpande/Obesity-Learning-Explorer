import { eq } from 'drizzle-orm'
import { users } from '../../src/db/schema.ts'
import { getDb } from '../lib/db.ts'
import { methodNotAllowed, serverError } from '../lib/http.ts'
import { requireUser } from '../lib/requireUser.ts'

// GET /api/auth/me: who is signed in? Only the signed-in user's own name,
// email and Premium status (never their id or anyone else's data).
// Signed out (no cookie, an ended session, or a deleted user) answers 200
// with null: being signed out is a normal answer here, not an error, so
// every signed-out visit doesn't log a red 401 in the browser console.
export default async function handler(req: Request) {
  if (req.method !== 'GET') return methodNotAllowed(['GET'])
  try {
    const auth = await requireUser(req)
    if (auth instanceof Response) return json(null)

    const [me] = await getDb()
      .select({
        name: users.name,
        email: users.email,
        isPremium: users.isPremium,
      })
      .from(users)
      .where(eq(users.id, auth.userId))
      .limit(1)
    return json(me ?? null)
  } catch (err) {
    return serverError('GET /api/auth/me', err)
  }
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
  })
}

export const config = { path: '/api/auth/me' }
