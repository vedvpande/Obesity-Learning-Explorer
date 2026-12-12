import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Loading } from '../components/ui/DataState.tsx'
import { useAuth } from './auth.ts'

// Wraps pages that show a user's own data. Signed out → /login, then back.
function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-page px-4 py-12 sm:px-6 lg:px-8">
        <Loading label="Checking sign-in…" />
      </div>
    )
  }
  if (status === 'signedOut') {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  return children
}

export default RequireAuth
