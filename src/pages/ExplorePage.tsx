import { Link, useSearchParams } from 'react-router'
import FactCard from '../components/FactCard.tsx'
import TrendChart from '../components/TrendChart.tsx'
import { useCountrySeries } from '../hooks/useCountrySeries.ts'
import { useExploreData } from '../hooks/useExploreData.ts'
import { track } from '../lib/analytics.ts'
import { latestRate } from '../lib/facts.ts'
import { START_YEAR } from '../lib/rankings.ts'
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
import { toTrendSeries } from '../lib/trend.ts'

function ExplorePage() {
  const explore = useExploreData()
  const [searchParams, setSearchParams] = useSearchParams()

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

  // ?compare=FRA: a second country for the trend chart and a second fact
  // card. Only valid next to a first country, and never the same one.
  const compareCode = searchParams.get('compare') ?? ''
  const compare = country
    ? countries.find((c) => c.code === compareCode && c.code !== country.code)
    : undefined
  const compareRow =
    compare && explore.status === 'ready'
      ? latestRate(explore.data.rates, compare.code)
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
    setCountries(value, compare?.code ?? '')
    if (value) track('country_looked_up', { country: value })
  }

  function handleCompare(value: string) {
    setCountries(country?.code ?? '', value)
  }

  // The 1990 value, shown under the latest rate on each fact card.
  function startRate(countryCode: string) {
    return explore.status === 'ready'
      ? explore.data.rates.find(
          (r) => r.countryCode === countryCode && r.year === START_YEAR,
        )
      : undefined
  }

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
              {country && row ? (
                <div className="space-y-6">
                  <FactCard
                    key={country.code}
                    heading="Fact"
                    country={country}
                    row={row}
                    start={startRate(country.code)}
                    testId="fact"
                  />
                  {compare && compareRow && (
                    <FactCard
                      key={compare.code}
                      heading="Comparison"
                      country={compare}
                      row={compareRow}
                      start={startRate(compare.code)}
                      testId="compare-fact"
                    />
                  )}
                </div>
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
