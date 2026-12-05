import { usePostHog } from '@posthog/react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { fetchMe, signOut as apiSignOut } from '../api/client.ts'
import { AuthContext, type AuthValue, type User } from './auth.ts'

// Holds the real sign-in state for the whole app, from GET /api/auth/me.
function AuthProvider({ children }: { children: ReactNode }) {
  const posthog = usePostHog()
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthValue['status']>('loading')
  const identifiedUserId = useRef<string | null>(null)

  const identify = useCallback(
    (nextUser: User | null) => {
      if (!nextUser || !posthog || identifiedUserId.current === nextUser.id) {
        return
      }
      if (identifiedUserId.current) posthog.reset()
      posthog.identify(nextUser.id, {
        email: nextUser.email,
        ...(nextUser.name ? { name: nextUser.name } : {}),
      })
      identifiedUserId.current = nextUser.id
    },
    [posthog],
  )

  const refresh = useCallback(async () => {
    const me = await fetchMe()
    setUser(me)
    setStatus(me ? 'signedIn' : 'signedOut')
    identify(me)
  }, [identify])

  useEffect(() => {
    let cancelled = false
    fetchMe().then((me) => {
      if (cancelled) return
      setUser(me)
      setStatus(me ? 'signedIn' : 'signedOut')
      identify(me)
    })
    return () => {
      cancelled = true
    }
  }, [identify])

  // Always shows "signed out", even if the request fails (e.g. offline);
  // the cookie then simply expires on its own.
  const signOut = useCallback(async () => {
    try {
      await apiSignOut()
    } catch {
      // nothing more to do
    }
    if (identifiedUserId.current) {
      posthog?.capture('user_signed_out')
      posthog?.reset()
    }
    identifiedUserId.current = null
    setUser(null)
    setStatus('signedOut')
  }, [posthog])

  return (
    <AuthContext.Provider value={{ status, user, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export default AuthProvider
