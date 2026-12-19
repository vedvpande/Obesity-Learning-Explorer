import { useId, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useAuth } from '../auth/auth.ts'
import { BrandLink } from '../components/Brand.tsx'
import {
  ConsentBanner,
  ConsentSettingsButton,
} from '../components/ConsentBanner.tsx'
import ThemeToggle from '../components/ThemeToggle.tsx'
import Icon from '../components/ui/Icon.tsx'
import { pageContainer } from '../components/ui/styles.ts'
import { OWID_SOURCE } from '../db/seedData.ts'
import { paymentsEnabled } from '../lib/premium.ts'
import { AccountArea, SafetyNote, SkipLink } from './shared.tsx'
import { useScrollOnNavigate } from './layoutHooks.ts'

const publicNav = [
  { to: '/explore', label: 'Explore' },
  { to: '/rankings', label: 'Rankings' },
  { to: '/learn', label: 'Learn' },
  { to: '/about', label: 'About' },
]

// Header, navigation and footer for every public page.
function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  useScrollOnNavigate()

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <SkipLink />

      <header className="sticky top-0 z-30 border-b border-line bg-page">
        <div
          className={`${pageContainer} flex flex-wrap items-center gap-x-3 gap-y-2 py-3 md:gap-x-8`}
        >
          <BrandLink className="mr-auto md:mr-0" />

          {/* One element: a row on desktop, a panel under the bar on phones. */}
          <div
            id={menuId}
            className={`${menuOpen ? 'flex' : 'hidden'} order-last w-full flex-col gap-2 border-t border-line pt-3 pb-2 md:order-none md:flex md:w-auto md:flex-1 md:flex-row md:items-center md:border-0 md:p-0`}
          >
            <nav aria-label="Main" className="md:flex-1">
              <ul className="flex flex-col md:flex-row md:items-center md:gap-1">
                {publicNav.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex h-11 items-center border-l-2 px-3 text-sm font-medium transition-colors md:h-10 md:border-b-2 md:border-l-0 ${
                          isActive
                            ? 'border-accent text-ink'
                            : 'border-transparent text-ink-2 hover:text-ink'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
            <ThemeToggle compact />
          </div>

          <div className="flex items-center gap-2">
            <AccountArea />
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex size-10 items-center justify-center rounded-md text-ink hover:bg-sunken md:hidden"
            >
              <Icon name={menuOpen ? 'close' : 'menu'} />
              <span className="sr-only">Menu</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <SiteFooter />
      <ConsentBanner />
    </div>
  )
}

function SiteFooter() {
  const { status } = useAuth()
  const link = 'text-sm text-ink-2 hover:text-ink hover:underline'
  const heading = 'text-meta font-semibold tracking-label text-ink uppercase'

  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className={`${pageContainer} py-12`}>
        <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="max-w-sm">
            <BrandLink />
            <p className="mt-4 text-sm leading-6 text-ink-2">
              A student learning project for looking up, comparing and citing
              adult obesity rates by country. Not affiliated with the WHO or Our
              World in Data.
            </p>
          </div>

          <nav aria-label="Data">
            <h2 className={heading}>Data</h2>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/explore" className={link}>
                  Look up a country
                </Link>
              </li>
              <li>
                <Link to="/rankings" className={link}>
                  Rankings table
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Learning">
            <h2 className={heading}>Learning</h2>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/learn" className={link}>
                  Guides
                </Link>
              </li>
              <li>
                <Link to="/learn#cite-heading" className={link}>
                  How to cite
                </Link>
              </li>
              <li>
                <Link to="/about" className={link}>
                  About and method
                </Link>
              </li>
              <li>
                <Link to="/licenses" className={link}>
                  Licenses and credits
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Account">
            <h2 className={heading}>Your work</h2>
            <ul className="mt-4 space-y-3">
              <li>
                <Link to="/my-report" className={link}>
                  My Report
                </Link>
              </li>
              {paymentsEnabled() && (
                <li>
                  <Link to="/premium" className={link}>
                    Support the project
                  </Link>
                </li>
              )}
              {status === 'signedOut' && (
                <li>
                  <Link to="/login" className={link}>
                    Sign in to save facts
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-6 border-t border-line pt-6 md:flex-row md:items-start md:justify-between">
          <SafetyNote />
          <div className="text-sm text-ink-2 md:max-w-sm md:text-right">
            <p>Data: {OWID_SOURCE}, 1990–2022.</p>
            <ConsentSettingsButton />
          </div>
        </div>
      </div>
    </footer>
  )
}

export default PublicLayout
