import { Link, Outlet } from 'react-router'
import { BrandLink } from '../components/Brand.tsx'
import { ConsentBanner } from '../components/ConsentBanner.tsx'
import ThemeToggle from '../components/ThemeToggle.tsx'
import Icon from '../components/ui/Icon.tsx'
import { EXAMPLE_COUNTRY, EXAMPLE_ROW } from '../lib/facts.ts'
import { SafetyNote, SkipLink } from './shared.tsx'
import { useScrollOnNavigate } from './layoutHooks.ts'

// Sign-in pages: brand panel (45%) and form panel (55%) on desktop; on
// phones the panel shrinks to a navy bar with the wordmark.
function AuthLayout() {
  useScrollOnNavigate()
  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <SkipLink />
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[45fr_55fr]">
        <aside
          aria-label="About this site"
          className="bg-navy text-navy-ink dark:border-r dark:border-line"
        >
          <div className="flex h-full flex-col px-4 py-4 sm:px-6 lg:px-12 lg:py-12">
            <BrandLink
              tone="onNavy"
              markClassName="rounded-md ring-1 ring-navy-muted/40"
            />

            <div className="mt-auto hidden max-w-md pt-16 lg:block">
              <p className="font-serif text-section font-semibold">
                Save the facts you find, with the source attached.
              </p>
              <p className="mt-4 text-base leading-7 text-navy-muted">
                Signed-in students keep a private report of the country facts
                they plan to cite, then copy every citation at once.
              </p>
              <CitationAnatomy />
            </div>
          </div>
        </aside>

        <div className="flex flex-1 flex-col">
          <header className="flex items-center justify-between px-4 py-4 sm:px-6 lg:px-12">
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-sm text-sm font-medium text-ink-2 hover:text-ink"
            >
              <Icon name="arrowRight" size={16} className="rotate-180" />
              Back to the site
            </Link>
            <ThemeToggle compact />
          </header>

          <main
            id="main"
            tabIndex={-1}
            className="flex flex-1 items-start justify-center px-4 py-8 focus:outline-none sm:px-6 lg:items-center lg:py-12"
          >
            <div className="w-full max-w-md">
              <Outlet />
            </div>
          </main>

          <footer className="border-t border-line px-4 py-6 sm:px-6 lg:px-12">
            <SafetyNote />
          </footer>
        </div>
      </div>
      {/* Outside the split, so it spans the full width. */}
      <ConsentBanner />
    </div>
  )
}

// What a saved fact is made of, using a real value from the dataset.
function CitationAnatomy() {
  const parts = [
    ['Country', EXAMPLE_COUNTRY.name],
    ['Year', String(EXAMPLE_ROW.year)],
    ['Adults with obesity', `${EXAMPLE_ROW.ratePercent.toFixed(1)}%`],
    ['Source', 'Our World in Data (WHO data)'],
  ] as const
  return (
    <figure className="mt-10 border-t border-navy-muted/30 pt-6">
      <figcaption className="text-meta font-semibold tracking-label text-gold uppercase">
        What a saved fact contains
      </figcaption>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
        {parts.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-navy-muted">{label}</dt>
            <dd className="font-medium text-navy-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </figure>
  )
}

export default AuthLayout
