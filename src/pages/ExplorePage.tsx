import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import SaveFactForm from '../components/SaveFactForm.tsx'
import { useExploreData } from '../hooks/useExploreData.ts'
import { track } from '../lib/analytics.ts'
import { buildFactSentence, latestRate } from '../lib/facts.ts'
import { formatRate, START_YEAR } from '../lib/rankings.ts'
import { Loading, LoadError } from '../components/ui/DataState.tsx'
import Icon from '../components/ui/Icon.tsx'
import PageHeader from '../components/ui/PageHeader.tsx'
import {
  buttonClass,
  hintClass,
  inputClass,
  labelClass,
  pageContainer,
  textLink,
} from '../components/ui/styles.ts'
import { isValidRate } from '../lib/rates.ts'

function ExplorePage() {
  const explore = useExploreData()
  const [searchParams, setSearchParams] = useSearchParams()
  const [copyStatus, setCopyStatus] = useState('')

  const countries =
    explore.status === 'ready'
      ? [...explore.data.countries].sort((a, b) => a.name.localeCompare(b.name))
      : []
  const code = searchParams.get('country') ?? ''
  const country = countries.find((c) => c.code === code)
  const row =
    country && explore.status === 'ready'
      ? latestRate(explore.data.rates, country.code)
      : undefined
  const sentence = country && row ? buildFactSentence(country, row) : ''
  // An impossible rate shows "No data": nothing to copy or save.
  const citable = row !== undefined && isValidRate(row.ratePercent)

  function handleChange(value: string) {
    setCopyStatus('')
    setSearchParams(value ? { country: value } : {})
    if (value) track('country_looked_up', { country: value })
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(sentence)
      setCopyStatus('Copied')
      track('fact_copied', { source: 'explore', fact_count: 1 })
    } catch {
      setCopyStatus("Couldn't copy. Select the sentence and copy it yourself.")
    }
  }

  const start =
    country && explore.status === 'ready'
      ? explore.data.rates.find(
          (r) => r.countryCode === country.code && r.year === START_YEAR,
        )
      : undefined

  return (
    <div className={`${pageContainer} pt-12 pb-8 lg:pt-16`}>
      <PageHeader
        eyebrow="Explore the data"
        title="Look up a country"
        lead="Choose a country to see the share of adults (18+) with obesity, then copy it as a sentence with its year and source."
      />

      <div className="mt-12">
        {explore.status === 'loading' && <Loading label="Loading data…" />}

        {explore.status === 'error' && (
          <LoadError
            message="Couldn't load data. Try again."
            onRetry={explore.retry}
          />
        )}

        {explore.status === 'ready' && (
          <div className="grid gap-10 lg:grid-cols-[18rem_1fr] lg:gap-16">
            <div>
              <label htmlFor="country" className={labelClass}>
                Country
              </label>
              <select
                id="country"
                value={country ? country.code : ''}
                onChange={(e) => handleChange(e.target.value)}
                className={`${inputClass} mt-2`}
              >
                <option value="">Choose a country</option>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
              <p className={`${hintClass} mt-3`}>
                {countries.length} countries, adults aged 18 and over. Want them
                all side by side?{' '}
                <Link to="/rankings" className={textLink}>
                  See the rankings
                </Link>
                .
              </p>
            </div>

            <div className="min-w-0">
              {sentence && country && row ? (
                <section
                  aria-labelledby="fact-heading"
                  className="rounded-lg border border-line bg-surface shadow-sm"
                >
                  <div className="border-b border-line px-6 py-6 sm:px-8">
                    <h2
                      id="fact-heading"
                      className="text-meta font-semibold tracking-label text-ink-2 uppercase"
                    >
                      Fact
                    </h2>
                    <p className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <span className="font-serif text-title font-semibold text-ink tabular-nums">
                        {citable
                          ? `${formatRate(row.ratePercent)}%`
                          : 'No data'}
                      </span>
                      <span className="text-ink-2">
                        of adults in {country.name}, {row.year}
                      </span>
                    </p>
                    {start &&
                      start.year !== row.year &&
                      isValidRate(start.ratePercent) && (
                        <p className="mt-2 text-sm text-ink-2 tabular-nums">
                          In {start.year}: {formatRate(start.ratePercent)}%
                        </p>
                      )}
                  </div>

                  <div className="px-6 py-6 sm:px-8">
                    <p className="text-meta font-semibold tracking-label text-ink-2 uppercase">
                      Citation
                    </p>
                    <p
                      data-testid="fact"
                      className="mt-3 border-l-2 border-gold pl-4 font-serif text-lg leading-8 text-ink"
                    >
                      {sentence}
                    </p>
                    {citable && (
                      <div className="mt-6 flex flex-wrap items-center gap-4">
                        <button
                          type="button"
                          onClick={handleCopy}
                          className={buttonClass('primary')}
                        >
                          <Icon name="copy" size={16} />
                          Copy this fact
                        </button>
                        <p
                          aria-live="polite"
                          className="min-h-6 text-sm text-ink-2"
                        >
                          {copyStatus}
                        </p>
                      </div>
                    )}
                    {citable && <SaveFactForm country={country} row={row} />}
                  </div>
                </section>
              ) : (
                <div className="rounded-lg border border-dashed border-line-strong px-6 py-12 text-center sm:px-8">
                  <Icon
                    name="search"
                    size={24}
                    className="mx-auto text-ink-3"
                  />
                  <p className="mt-3 font-semibold text-ink">
                    No country chosen yet
                  </p>
                  <p className={`${hintClass} mx-auto mt-1 max-w-sm`}>
                    Pick one from the list to see its rate and a citation you
                    can copy.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ExplorePage
