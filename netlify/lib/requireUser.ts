import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../src/db/schema.ts'
import { getDb } from './db.ts'
import { error } from './http.ts'
import { readCookie, readSessionToken, SESSION_COOKIE } from './session.ts'

const uuid = z.uuid()

// Every protected function starts with:
//   const auth = await requireUser(req)
//   if (auth instanceof Response) return auth
//   ...then use auth.userId in every query.
// Answers 401 if there is no valid session, the user no longer exists, or
// they have signed out since this token was made.
export async function requireUser(
  req: Request,
): Promise<{ userId: string } | Response> {
  const token = readCookie(req, SESSION_COOKIE)
  if (!token) return error(401, 'Sign in to continue.')

  const session = await readSessionToken(token)
  if (!session || !uuid.safeParse(session.userId).success) {
    return error(401, 'Your session has ended. Please sign in again.')
  }

  const [user] = await getDb()
    .select({ id: users.id, sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1)
  // No user (deleted), or the token is from before their last sign-out.
  if (!user || user.sessionVersion !== session.version) {
    return error(401, 'Your session has ended. Please sign in again.')
  }

  return { userId: session.userId }
}
