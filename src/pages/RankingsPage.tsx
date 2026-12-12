import { useState } from 'react'
import { Link } from 'react-router'
import { useExploreData } from '../hooks/useExploreData.ts'
import { Loading, LoadError } from '../components/ui/DataState.tsx'
import Icon from '../components/ui/Icon.tsx'
import PageHeader from '../components/ui/PageHeader.tsx'
import { pageContainer } from '../components/ui/styles.ts'
import { track } from '../lib/analytics.ts'
import {
  buildRankingRows,
  END_YEAR,
  formatChange,
  formatRate,
  sortRows,
  START_YEAR,
  type SortDirection,
  type SortKey,
} from '../lib/rankings.ts'

const columns: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'name', label: 'Country', numeric: false },
  { key: 'rate1990', label: `Rate ${START_YEAR} (%)`, numeric: true },
  { key: 'rate2022', label: `Rate ${END_YEAR} (%)`, numeric: true },
  { key: 'change', label: 'Change (percentage points)', numeric: true },
]

function RankingsPage() {
  const explore = useExploreData()
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [direction, setDirection] = useState<SortDirection>('ascending')

  function handleSort(key: SortKey) {
    const next: SortDirection =
      key === sortKey && direction === 'ascending' ? 'descending' : 'ascending'
    setSortKey(key)
    setDirection(next)
    track('rankings_sorted', { sort_by: key, direction: next })
  }

  const rows =
    explore.status === 'ready'
      ? sortRows(
          buildRankingRows(explore.data.countries, explore.data.rates),
          sortKey,
          direction,
        )
      : []
  const source =
    explore.status === 'ready' ? explore.data.rates[0]?.source : undefined
  const sortLabel = columns.find((c) => c.key === sortKey)?.label

  return (
    <div className={`${pageContainer} pt-12 pb-8 lg:pt-16`}>
      <PageHeader
        eyebrow="Compare countries"
        title="Rankings"
        lead="Compare every country. Select a column heading to sort the table, and select it again to reverse the order."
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
          // Only this box scrolls sideways on a phone, never the whole page.
          <div
            role="region"
            aria-labelledby="rankings-caption"
            tabIndex={0}
            className="overflow-x-auto rounded-lg border border-line bg-surface shadow-sm"
          >
            <table className="w-full min-w-xl border-collapse text-left">
              <caption
                id="rankings-caption"
                className="border-b border-line px-4 py-4 text-left text-sm text-ink-2 sm:px-6"
              >
                Share of adults (18+) with obesity in {START_YEAR} and{' '}
                {END_YEAR}, by country. Source: {source ?? 'unknown'}.
                <span className="sr-only">
                  {' '}
                  Sorted by {sortLabel}, {direction}.
                </span>
              </caption>
              <thead className="bg-sunken">
                <tr>
                  {columns.map((col) => {
                    const active = col.key === sortKey
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        aria-sort={active ? direction : undefined}
                        className={`px-2 py-2 text-sm font-semibold text-ink first:pl-2 sm:first:pl-4 ${col.numeric ? 'text-right' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className={`inline-flex items-center gap-1 rounded-sm px-2 py-1 hover:bg-line ${col.numeric ? 'flex-row-reverse text-right' : ''} ${active ? 'text-ink' : 'text-ink-2'}`}
                        >
                          {col.label}
                          <Icon
                            name={
                              active
                                ? direction === 'ascending'
                                  ? 'arrowUp'
                                  : 'arrowDown'
                                : 'sort'
                            }
                            size={16}
                            className={active ? 'text-accent' : 'text-ink-3'}
                          />
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.code}
                    className="border-t border-line hover:bg-sunken"
                  >
                    <th scope="row" className="px-4 py-3 font-normal sm:px-6">
                      <Link
                        to={`/explore?country=${row.code}`}
                        className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:text-accent hover:decoration-accent"
                      >
                        {row.name}
                      </Link>
                    </th>
                    <td className="px-4 py-3 text-right text-ink-2 tabular-nums">
                      {formatRate(row.rate1990)}
                    </td>
                    <td className="px-4 py-3 text-right text-ink tabular-nums">
                      {formatRate(row.rate2022)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums sm:pr-6">
                      {formatChange(row.change)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default RankingsPage
