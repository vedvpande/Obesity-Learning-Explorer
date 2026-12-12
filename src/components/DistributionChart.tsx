import { useId, useState, type PointerEvent } from 'react'
import { formatRate } from '../lib/rankings.ts'
import type { Overview, OverviewPoint } from '../lib/overview.ts'
import { inputClass, labelClass } from './ui/styles.ts'

type Row = { year: 1990 | 2022; key: 'rate1990' | 'rate2022'; y: number }
const TOP: Row = { year: 1990, key: 'rate1990', y: 32 }
const BOTTOM: Row = { year: 2022, key: 'rate2022', y: 80 }
const ROWS = [TOP, BOTTOM]

type Props = {
  overview: Overview
  highlight: string
  onHighlightChange: (code: string) => void
}

// Every country's adult obesity rate in 1990 (top row) and 2022 (bottom
// row) on one shared scale. One neutral series; the chosen country is the
// only coloured mark, joined across the two years.
function DistributionChart({ overview, highlight, onHighlightChange }: Props) {
  const { points, scaleMax, median1990, median2022 } = overview
  const selectId = useId()
  const [hover, setHover] = useState<{
    point: OverviewPoint
    row: Row
  } | null>(null)

  const pct = (v: number) => (v / scaleMax) * 100
  const ticks = Array.from({ length: scaleMax / 10 + 1 }, (_, i) => i * 10)
  const sorted = [...points].sort((a, b) => a.name.localeCompare(b.name))
  const chosen = points.find((p) => p.code === highlight)
  const medianFor = (r: Row) => (r === TOP ? median1990 : median2022)

  function handlePointer(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const value = ((e.clientX - box.left) / box.width) * scaleMax
    const row = (e.clientY - box.top) / box.height < 0.56 ? TOP : BOTTOM
    const key = row.key
    let nearest: OverviewPoint | undefined
    for (const p of points) {
      if (!nearest || Math.abs(p[key] - value) < Math.abs(nearest[key] - value))
        nearest = p
    }
    setHover(nearest ? { point: nearest, row } : null)
  }

  const summary = `Dot chart of ${points.length} countries. Median adult obesity rate ${formatRate(median1990)}% in 1990 and ${formatRate(median2022)}% in 2022.${
    chosen
      ? ` ${chosen.name} is highlighted: ${formatRate(chosen.rate1990)}% in 1990 and ${formatRate(chosen.rate2022)}% in 2022.`
      : ''
  }`

  return (
    <div>
      <div className="max-w-xs">
        <label htmlFor={selectId} className={labelClass}>
          Highlight a country
        </label>
        <select
          id={selectId}
          value={highlight}
          onChange={(e) => onHighlightChange(e.target.value)}
          className={`${inputClass} mt-2`}
        >
          {sorted.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-8 grid grid-cols-[3rem_1fr] gap-x-3">
        {/* Row labels */}
        <div
          aria-hidden="true"
          className="relative h-44 text-sm font-semibold text-ink"
        >
          {ROWS.map((r) => (
            <span
              key={r.year}
              className="absolute left-0 -translate-y-1/2 tabular-nums"
              style={{ top: `${r.y}%` }}
            >
              {r.year}
            </span>
          ))}
        </div>

        <div
          role="img"
          aria-label={summary}
          onPointerMove={handlePointer}
          onPointerLeave={() => setHover(null)}
          className="relative h-44 touch-pan-y"
        >
          {/* Recessive gridlines */}
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden="true"
              className="absolute inset-y-0 w-px bg-line"
              style={{ left: `${pct(t)}%` }}
            />
          ))}

          {/* Median markers, labelled above each row */}
          {ROWS.map((r) => (
            <div key={r.year} aria-hidden="true">
              <span
                className="absolute w-0.5 -translate-x-1/2 bg-ink"
                style={{
                  left: `${pct(medianFor(r))}%`,
                  top: `${r.y - 12}%`,
                  height: '24%',
                }}
              />
              <span
                className={`absolute text-meta whitespace-nowrap text-ink-2 ${pct(medianFor(r)) > 70 ? '-translate-x-full pr-2' : 'pl-2'}`}
                style={{ left: `${pct(medianFor(r))}%`, top: `${r.y - 26}%` }}
              >
                Median {formatRate(medianFor(r))}%
              </span>
            </div>
          ))}

          {/* One neutral dot per country per year */}
          {ROWS.map((r) =>
            points.map((p) => (
              <span
                key={`${r.year}-${p.code}`}
                aria-hidden="true"
                className="absolute size-2 -translate-1/2 rounded-full bg-ink-3/45"
                style={{ left: `${pct(p[r.key])}%`, top: `${r.y}%` }}
              />
            )),
          )}

          {/* The highlighted country: a line joining its two values */}
          {chosen && (
            <>
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 size-full overflow-visible"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <line
                  x1={pct(chosen.rate1990)}
                  y1={TOP.y}
                  x2={pct(chosen.rate2022)}
                  y2={BOTTOM.y}
                  className="stroke-accent"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {ROWS.map((r) => (
                <span
                  key={r.year}
                  aria-hidden="true"
                  className="absolute size-3 -translate-1/2 rounded-full bg-accent ring-2 ring-surface"
                  style={{ left: `${pct(chosen[r.key])}%`, top: `${r.y}%` }}
                />
              ))}
            </>
          )}

          {/* Hover: the nearest country in the row under the pointer */}
          {hover && (
            <>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute size-3 -translate-1/2 rounded-full border-2 border-ink bg-surface"
                style={{
                  left: `${pct(hover.point[hover.row.key])}%`,
                  top: `${hover.row.y}%`,
                }}
              />
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute z-10 rounded-md border border-line bg-surface px-3 py-2 text-sm whitespace-nowrap shadow-md ${pct(hover.point[hover.row.key]) > 60 ? '-translate-x-full' : ''}`}
                style={{
                  left: `${pct(hover.point[hover.row.key])}%`,
                  top: `${hover.row.y + 8}%`,
                }}
              >
                <p className="font-semibold text-ink">{hover.point.name}</p>
                <p className="text-ink-2 tabular-nums">
                  {hover.row.year}: {formatRate(hover.point[hover.row.key])}%
                </p>
              </div>
            </>
          )}
        </div>

        {/* x-axis */}
        <div />
        <div
          aria-hidden="true"
          className="relative mt-2 h-5 text-meta text-ink-2 tabular-nums"
        >
          {ticks.map((t) => (
            <span
              key={t}
              className={`absolute ${t === 0 ? '' : t === scaleMax ? '-translate-x-full' : '-translate-x-1/2'}`}
              style={{ left: `${pct(t)}%` }}
            >
              {t}%
            </span>
          ))}
        </div>
        <div />
        <p className="mt-2 text-meta text-ink-2">
          Share of adults (18+) with obesity. Each dot is one country.
        </p>
      </div>

      {chosen && (
        <p
          aria-live="polite"
          className="mt-6 flex flex-wrap items-center gap-x-2 text-base text-ink"
        >
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded-full bg-accent"
          />
          <span className="font-semibold">{chosen.name}:</span>
          <span className="tabular-nums">
            {formatRate(chosen.rate1990)}% in 1990 →{' '}
            {formatRate(chosen.rate2022)}% in 2022 (
            {chosen.change >= 0 ? '+' : '−'}
            {formatRate(Math.abs(chosen.change))} percentage points)
          </span>
        </p>
      )}
    </div>
  )
}

export default DistributionChart
