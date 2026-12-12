import { useEffect } from 'react'
import { useLocation } from 'react-router'

export const DISCLAIMER =
  'For learning only. This site does not diagnose or give medical advice.'
export const EMERGENCY = 'In an emergency, call your local emergency number.'

// On a new page, start at the top; on /page#id, scroll to that section.
export function useScrollOnNavigate() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null
    if (target) target.scrollIntoView?.()
    else document.documentElement.scrollTop = 0
  }, [pathname, hash])
}

// /login?next=<this page>, so signing in brings you back here.
export function useLoginHref() {
  const location = useLocation()
  if (location.pathname === '/login') return '/login'
  return `/login?next=${encodeURIComponent(location.pathname + location.search)}`
}
