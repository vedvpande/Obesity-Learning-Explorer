import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/auth.ts'
import Icon from '../components/ui/Icon.tsx'
import { buttonClass } from '../components/ui/styles.ts'
import { paymentsEnabled } from '../lib/premium.ts'
import { DISCLAIMER, EMERGENCY, useLoginHref } from './layoutHooks.ts'

// First focusable element on every page.
export function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-md bg-accent px-4 py-2 font-semibold text-accent-ink focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
    >
      Skip to main content
    </a>
  )
}

// The disclaimer and emergency line, shown in every layout's footer.
export function SafetyNote({ className = '' }: { className?: string }) {
  return (
    <div className={`space-y-1 text-sm text-ink-2 ${className}`}>
      <p>{DISCLAIMER}</p>
      <p>{EMERGENCY}</p>
    </div>
  )
}

// Signed out: a "Sign in" link. Signed in: the account menu.
export function AccountArea() {
  const { status } = useAuth()
  const loginHref = useLoginHref()
  if (status === 'signedIn') return <AccountMenu />
  if (status === 'signedOut')
    return (
      <Link
        to={loginHref}
        className={`${buttonClass('secondary', 'md')} max-sm:px-3`}
      >
        Sign in
      </Link>
    )
  // Loading: hold the space so the header doesn't jump.
  return <span aria-hidden="true" className="inline-block h-10 w-20" />
}

// A disclosure (button + panel), not an ARIA menu: Tab moves through the
// items, Escape or a click outside closes it.
export function AccountMenu() {
  const { user, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const wrapper = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!user) return null
  const displayName = user.name ?? user.email
  const close = () => setOpen(false)
  const item =
    'flex w-full items-center gap-3 rounded-sm px-3 py-2 text-left text-sm text-ink hover:bg-sunken'

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-10 items-center gap-2 rounded-md border border-line px-2 text-sm font-medium text-ink hover:border-line-strong sm:px-3"
      >
        <Icon name="user" className="text-ink-2" />
        <span className="sr-only sm:not-sr-only sm:max-w-40 sm:truncate">
          {displayName}
        </span>
        <span className="sr-only">, account menu</span>
        <Icon name="chevronDown" size={16} className="text-ink-2" />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute right-0 z-40 mt-2 w-64 rounded-lg border border-line bg-surface p-2 shadow-md"
      >
        <div className="border-b border-line px-3 pt-1 pb-3">
          <p className="truncate text-sm font-semibold text-ink">
            {displayName}
          </p>
          {user.name && (
            <p className="truncate text-meta text-ink-2">{user.email}</p>
          )}
          {user.isPremium && paymentsEnabled() && (
            <p className="mt-2 inline-flex items-center gap-1 text-meta font-semibold text-accent">
              <Icon name="check" size={16} />
              <span>Premium</span>
            </p>
          )}
        </div>
        <ul className="py-1">
          <li>
            <Link to="/my-report" onClick={close} className={item}>
              <Icon name="note" className="text-ink-2" />
              My Report
            </Link>
          </li>
          {!user.isPremium && paymentsEnabled() && (
            <li>
              <Link to="/premium" onClick={close} className={item}>
                <Icon name="check" className="text-ink-2" />
                Support the project
              </Link>
            </li>
          )}
        </ul>
        <div className="border-t border-line pt-1">
          <button
            type="button"
            onClick={() => {
              close()
              void signOut()
            }}
            className={item}
          >
            <Icon name="signOut" className="text-ink-2" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
