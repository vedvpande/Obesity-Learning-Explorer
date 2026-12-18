import { and, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../src/db/schema.ts'
import { checkMutation } from '../lib/csrf.ts'
import { getDb } from '../lib/db.ts'
import { methodNotAllowed, serverError } from '../lib/http.ts'
import {
  clearSessionCookie,
  readCookie,
  readSessionToken,
  SESSION_COOKIE,
} from '../lib/session.ts'

const uuid = z.uuid()

// POST /api/auth/logout: ends the session on the server and in the browser.
// Only accepted from our own site (CSRF check).
// - Server: raises the user's session_version, so every copy of the old
//   session token (on any device, or stolen) is refused from now on.
// - Browser: replaces the cookie with an empty one that expires immediately.
// The cookie is cleared even if the database step fails, and a request with
// no valid session still just clears the cookie.
export default async function handler(req: Request) {
  if (req.method !== 'POST') return methodNotAllowed(['POST'])
  const blocked = checkMutation(req)
  if (blocked) return blocked

  const headers = {
    'set-cookie': clearSessionCookie(),
    'cache-control': 'no-store',
  }

  try {
    const token = readCookie(req, SESSION_COOKIE)
    const session = token ? await readSessionToken(token) : null
    if (session && uuid.safeParse(session.userId).success) {
      // Only when the token is still current: an old token can't raise the
      // version again.
      await getDb()
        .update(users)
        .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
        .where(
          and(
            eq(users.id, session.userId),
            eq(users.sessionVersion, session.version),
          ),
        )
    }
  } catch (err) {
    const res = serverError('POST /api/auth/logout', err)
    for (const [name, value] of Object.entries(headers)) {
      res.headers.set(name, value)
    }
    return res
  }

  return new Response(null, { status: 204, headers })
}

export const config = { path: '/api/auth/logout' }
