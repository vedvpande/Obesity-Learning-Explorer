import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { BrandMark } from '../components/Brand.tsx'
import {
  ConsentBanner,
  ConsentSettingsButton,
} from '../components/ConsentBanner.tsx'
import ThemeToggle from '../components/ThemeToggle.tsx'
import Icon from '../components/ui/Icon.tsx'
import { AccountMenu, SafetyNote, SkipLink } from './shared.tsx'
import { useScrollOnNavigate } from './layoutHooks.ts'

// Signed-in pages. Kept light: there is one signed-in page today, so a
// workspace bar replaces the public navigation instead of a sidebar.
const appNav = [{ to: '/my-report', label: 'My Report' }]

const pageNames: Record<string, string> = { '/my-report': 'My Report' }

function AppLayout() {
  const { pathname } = useLocation()
  const current = pageNames[pathname]
  useScrollOnNavigate()

  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <SkipLink />

      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-page items-center gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            aria-label="Obesity Learning Explorer, home"
            className="rounded-md"
          >
            <BrandMark />
          </Link>
          <span aria-hidden="true" className="h-6 w-px bg-line" />
          <nav aria-label="Workspace" className="flex-1">
            <ul className="flex items-center gap-1">
              {appNav.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end
                    className={({ isActive }) =>
                      `inline-flex h-9 items-center rounded-md px-3 text-sm font-medium ${
                        isActive
                          ? 'bg-accent-soft text-ink'
                          : 'text-ink-2 hover:bg-sunken hover:text-ink'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <Link
                  to="/explore"
                  className="inline-flex h-9 items-center gap-1 rounded-md px-3 text-sm font-medium text-ink-2 hover:bg-sunken hover:text-ink"
                >
                  <Icon name="search" size={16} />
                  <span>
                    Find facts
                    <span className="sr-only sm:not-sr-only"> to save</span>
                  </span>
                </Link>
              </li>
            </ul>
          </nav>
          <ThemeToggle compact />
          <AccountMenu />
        </div>
      </header>

      {current && (
        <nav
          aria-label="Breadcrumb"
          className="mx-auto w-full max-w-page px-4 pt-6 sm:px-6 lg:px-8"
        >
          <ol className="flex items-center gap-1 text-sm text-ink-2">
            <li>
              <Link to="/" className="hover:text-ink hover:underline">
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <Icon name="chevronRight" size={16} className="text-ink-3" />
            </li>
            <li aria-current="page" className="font-medium text-ink">
              {current}
            </li>
          </ol>
        </nav>
      )}

      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-line">
        <div className="mx-auto flex w-full max-w-page flex-col gap-4 px-4 py-6 sm:flex-row sm:items-start sm:justify-between sm:px-6 lg:px-8">
          <SafetyNote />
          <div className="text-sm text-ink-2">
            <ConsentSettingsButton />
          </div>
        </div>
      </footer>
      <ConsentBanner />
    </div>
  )
}

export default AppLayout
