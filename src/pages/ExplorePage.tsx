import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import SaveFactForm from '../components/SaveFactForm.tsx'
import TrendChart from '../components/TrendChart.tsx'
import { useCountrySeries } from '../hooks/useCountrySeries.ts'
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
import { toTrendSeries } from '../lib/trend.ts'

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

  // ?compare=FRA: a second country for the trend chart. Only valid next to
  // a first country, and never the same one.
  const compareCode = searchParams.get('compare') ?? ''
  const compare = country
    ? countries.find((c) => c.code === compareCode && c.code !== country.code)
    : undefined

  const firstSeries = useCountrySeries(country?.code ?? '')
  const secondSeries = useCountrySeries(compare?.code ?? '')

  function setCountries(first: string, second: string) {
    const params: Record<string, string> = {}
    if (first) params.country = first
    if (first && second && second !== first) params.compare = second
    setSearchParams(params)
  }

  function handleChange(value: string) {
    setCopyStatus('')
    setCountries(value, compare?.code ?? '')
    if (value) track('country_looked_up', { country: value })
  }

  function handleCompare(value: string) {
    setCountries(country?.code ?? '', value)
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
        lead="Choose a country to see the share of adults (18+) with obesity, then copy it as a sentence with its year and source. See how it changed since 1990, and compare it with another country."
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

              {country && (
                <div className="mt-8">
                  <label htmlFor="compare" className={labelClass}>
                    Compare with (optional)
                  </label>
                  <select
                    id="compare"
                    value={compare ? compare.code : ''}
                    onChange={(e) => handleCompare(e.target.value)}
                    className={`${inputClass} mt-2`}
                  >
                    <option value="">No comparison</option>
                    {countries
                      .filter((c) => c.code !== country.code)
                      .map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                  {compare && (
                    <button
                      type="button"
                      onClick={() => handleCompare('')}
                      className={`${buttonClass('quiet', 'sm')} mt-3`}
                    >
                      Clear comparison
                    </button>
                  )}
                </div>
              )}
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

            {country && (
              <div className="min-w-0 lg:col-span-2">
                {firstSeries.status === 'error' ||
                secondSeries.status === 'error' ? (
                  <LoadError
                    message="Couldn't load the trend. Try again."
                    onRetry={() => {
                      if (firstSeries.status === 'error') firstSeries.retry()
                      if (secondSeries.status === 'error') secondSeries.retry()
                    }}
                  />
                ) : firstSeries.status === 'ready' &&
                  (!compare || secondSeries.status === 'ready') ? (
                  <TrendChart
                    series={[
                      toTrendSeries(firstSeries.data),
                      ...(secondSeries.status === 'ready' && compare
                        ? [toTrendSeries(secondSeries.data)]
                        : []),
                    ]}
                  />
                ) : (
                  <Loading label="Loading trend…" />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ExplorePage
