import { useId, useState, type PointerEvent } from 'react'
import { END_YEAR, START_YEAR } from '../lib/rankings.ts'
import {
  axisMax,
  formatTrendRate,
  segments,
  tableRows,
  trendSentence,
  X_TICKS,
  yTicks,
  type TrendSeries,
} from '../lib/trend.ts'
import { buttonClass } from './ui/styles.ts'

type Props = {
  // One country, or two to compare. The first is always the solid line.
  series: TrendSeries[]
}

// The two lines differ by more than colour: solid with round markers, and
// dashed with square markers, so they can be told apart without colour.
const STYLES = [
  {
    stroke: 'stroke-accent',
    dash: undefined,
    marker: 'rounded-full bg-accent',
  },
  { stroke: 'stroke-ink-2', dash: '6 4', marker: 'bg-ink-2' },
] as const

const SPAN = END_YEAR - START_YEAR

function Swatch({ index }: { index: number }) {
  const style = STYLES[index]!
  return (
    <span aria-hidden="true" className="relative inline-block h-3 w-8 shrink-0">
      <svg className="absolute inset-0 size-full overflow-visible">
        <line
          x1="0"
          y1="50%"
          x2="100%"
          y2="50%"
          className={style.stroke}
          strokeWidth="2.5"
          strokeDasharray={style.dash}
        />
      </svg>
      <span
        className={`absolute top-1/2 left-1/2 size-2.5 -translate-1/2 ring-2 ring-surface ${style.marker}`}
      />
    </span>
  )
}

// A line chart of the adult obesity rate for every year 1990-2022, drawn
// with plain SVG and HTML (no chart library). Screen readers get the
// summary as the chart's name, and everyone can open the data as a table.
function TrendChart({ series }: Props) {
  const titleId = useId()
  const tableId = useId()
  const [showTable, setShowTable] = useState(false)
  const [hoverYear, setHoverYear] = useState<number | null>(null)

  const max = axisMax(series)
  const ticks = yTicks(max)
  const x = (year: number) => ((year - START_YEAR) / SPAN) * 100
  const y = (value: number) => 100 - (value / max) * 100

  const names = series.map((s) => s.name)
  const title = `Adult obesity rate in ${names.join(' and ')}, ${START_YEAR}–${END_YEAR}`
  const sentences = series.map(trendSentence)
  const sources = [
    ...new Set(series.map((s) => s.source).filter((s) => s !== null)),
  ]

  function handlePointer(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const share = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width))
    setHoverYear(START_YEAR + Math.round(share * SPAN))
  }

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-lg border border-line bg-surface px-4 py-6 shadow-sm sm:px-8"
    >
      <h2 id={titleId} className="font-serif text-xl font-semibold text-ink">
        {title}
      </h2>

      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
        {series.map((s, i) => (
          <li key={s.code} className="flex items-center gap-2">
            <Swatch index={i} />
            {s.name}
            <span className="sr-only">
              {i === 0 ? '(solid line)' : '(dashed line)'}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-6 text-meta text-ink-2">Adults (18+) with obesity (%)</p>
      <div className="mt-3 grid grid-cols-[2.25rem_1fr] gap-x-2">
        {/* y-axis labels */}
        <div
          aria-hidden="true"
          className="relative h-56 text-meta text-ink-2 tabular-nums sm:h-72"
        >
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${y(t)}%` }}
            >
              {t}%
            </span>
          ))}
        </div>

        <div
          role="img"
          aria-label={`Line chart. ${sentences.join(' ')}`}
          onPointerMove={handlePointer}
          onPointerLeave={() => setHoverYear(null)}
          className="relative h-56 touch-pan-y sm:h-72"
        >
          {/* Recessive gridlines; the 0% line is the stronger baseline */}
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden="true"
              className={`absolute inset-x-0 h-px ${t === 0 ? 'bg-line-strong' : 'bg-line'}`}
              style={{ top: `${y(t)}%` }}
            />
          ))}

          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {series.map((s, i) =>
              segments(s).map((run) => (
                <polyline
                  key={`${s.code}-${run[0]![0]}`}
                  points={run.map(([yr, v]) => `${x(yr)},${y(v)}`).join(' ')}
                  fill="none"
                  className={STYLES[i]!.stroke}
                  strokeWidth="2.5"
                  strokeDasharray={STYLES[i]!.dash}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )),
            )}
            {hoverYear !== null && (
              <line
                x1={x(hoverYear)}
                x2={x(hoverYear)}
                y1="0"
                y2="100"
                className="stroke-line-strong"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Markers at the first and last year with data (and any lone year) */}
          {series.map((s, i) =>
            segments(s).flatMap((run, r, runs) =>
              run
                .filter(
                  (_, k) =>
                    (r === 0 && k === 0) ||
                    (r === runs.length - 1 && k === run.length - 1) ||
                    run.length === 1,
                )
                .map(([yr, v]) => (
                  <span
                    key={`${s.code}-${yr}`}
                    aria-hidden="true"
                    className={`absolute size-2.5 -translate-1/2 ring-2 ring-surface ${STYLES[i]!.marker}`}
                    style={{ left: `${x(yr)}%`, top: `${y(v)}%` }}
                  />
                )),
            ),
          )}

          {/* Hover: every country's value in the year under the pointer */}
          {hoverYear !== null && (
            <>
              {series.map((s, i) => {
                const v = s.values.get(hoverYear)
                return v === undefined ? null : (
                  <span
                    key={s.code}
                    aria-hidden="true"
                    className={`pointer-events-none absolute size-3 -translate-1/2 ring-2 ring-surface ${STYLES[i]!.marker}`}
                    style={{ left: `${x(hoverYear)}%`, top: `${y(v)}%` }}
                  />
                )
              })}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 z-10 rounded-md border border-line bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-md ${x(hoverYear) > 55 ? '-translate-x-full -ml-3' : 'ml-3'}`}
                style={{ left: `${x(hoverYear)}%` }}
              >
                <p className="font-semibold text-ink tabular-nums">
                  {hoverYear}
                </p>
                {series.map((s) => (
                  <p key={s.code} className="text-ink-2 tabular-nums">
                    {s.name}: {formatTrendRate(s.values.get(hoverYear))}
                    {s.values.has(hoverYear) ? '%' : ''}
                  </p>
                ))}
              </div>
            </>
          )}
        </div>

        {/* x-axis labels */}
        <div />
        <div
          aria-hidden="true"
          className="relative mt-2 h-5 text-meta text-ink-2 tabular-nums"
        >
          {X_TICKS.map((t) => (
            <span
              key={t}
              className={`absolute ${t === START_YEAR ? '' : t === END_YEAR ? '-translate-x-full' : '-translate-x-1/2'}`}
              style={{ left: `${x(t)}%` }}
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      {sources.length > 0 && (
        <p className="mt-4 text-meta text-ink-2">
          Source: {sources.join('; ')}
        </p>
      )}

      <div aria-live="polite" className="mt-6 space-y-2 text-base text-ink">
        {sentences.map((sentence) => (
          <p key={sentence} data-testid="trend-summary">
            {sentence}
          </p>
        ))}
      </div>

      <button
        type="button"
        aria-expanded={showTable}
        aria-controls={tableId}
        onClick={() => setShowTable((v) => !v)}
        className={`${buttonClass('secondary', 'sm')} mt-6`}
      >
        {showTable ? 'Hide data table' : 'Show data as table'}
      </button>

      <div id={tableId} hidden={!showTable} className="mt-4">
        {showTable && (
          // Focusable, so keyboard users can scroll the table.
          <div
            tabIndex={0}
            role="region"
            aria-label={`Data table: ${title}`}
            className="max-h-96 overflow-auto rounded-md border border-line"
          >
            <table className="w-full text-left text-sm tabular-nums">
              <caption className="sr-only">
                {title}. Share of adults (18+) with obesity, %.
              </caption>
              <thead className="sticky top-0 bg-sunken text-ink">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Year
                  </th>
                  {series.map((s) => (
                    <th
                      key={s.code}
                      scope="col"
                      className="px-4 py-2 text-right font-semibold"
                    >
                      {s.name} (%)
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows(series).map((row) => (
                  <tr key={row.year} className="border-t border-line">
                    <th
                      scope="row"
                      className="px-4 py-1.5 font-normal text-ink"
                    >
                      {row.year}
                    </th>
                    {row.values.map((v, i) => (
                      <td
                        key={series[i]!.code}
                        className="px-4 py-1.5 text-right text-ink"
                      >
                        {formatTrendRate(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

export default TrendChart
