import { useId, useState } from 'react'
import type { Country, RateRow } from '../api/types.ts'
import { track } from '../lib/analytics.ts'
import { buildFactSentence } from '../lib/facts.ts'
import { formatRate } from '../lib/rankings.ts'
import { isValidRate } from '../lib/rates.ts'
import SaveFactForm from './SaveFactForm.tsx'
import Icon from './ui/Icon.tsx'
import { buttonClass } from './ui/styles.ts'

type Props = {
  // "Fact" for the chosen country, "Comparison" for the second one.
  heading: string
  country: Country
  // The latest year with data, and the 1990 value if there is one.
  row: RateRow
  start?: RateRow
  testId: string
}

// One country's rate, its citation sentence, "Copy this fact" and the
// Save to My Report form. Explore shows one, or two when comparing.
// Give it key={country.code} so the "Copied" message resets per country.
function FactCard({ heading, country, row, start, testId }: Props) {
  const headingId = useId()
  const [copyStatus, setCopyStatus] = useState('')
  const sentence = buildFactSentence(country, row)
  // An impossible rate shows "No data": nothing to copy or save.
  const citable = isValidRate(row.ratePercent)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(sentence)
      setCopyStatus('Copied')
      track('fact_copied', { source: 'explore', fact_count: 1 })
    } catch {
      setCopyStatus("Couldn't copy. Select the sentence and copy it yourself.")
    }
  }

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-lg border border-line bg-surface shadow-sm"
    >
      <div className="border-b border-line px-6 py-6 sm:px-8">
        <h2
          id={headingId}
          className="text-meta font-semibold tracking-label text-ink-2 uppercase"
        >
          {heading}
        </h2>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="font-serif text-title font-semibold text-ink tabular-nums">
            {citable ? `${formatRate(row.ratePercent)}%` : 'No data'}
          </span>
          <span className="text-ink-2">
            of adults in {country.name}, {row.year}
          </span>
        </p>
        {start && start.year !== row.year && isValidRate(start.ratePercent) && (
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
          data-testid={testId}
          className="mt-3 border-l-2 border-gold pl-4 font-serif text-lg leading-8 text-ink"
        >
          {sentence}
        </p>
        {citable && (
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleCopy}
              aria-label={`Copy this fact about ${country.name}`}
              className={buttonClass('primary')}
            >
              <Icon name="copy" size={16} />
              Copy this fact
            </button>
            <p aria-live="polite" className="min-h-6 text-sm text-ink-2">
              {copyStatus}
            </p>
          </div>
        )}
        {citable && <SaveFactForm country={country} row={row} />}
      </div>
    </section>
  )
}

export default FactCard
