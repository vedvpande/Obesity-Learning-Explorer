import { useId, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/auth.ts'
import { NOTE_MAX_LENGTH } from '../lib/savedFactInput.ts'
import { createSavedFact } from '../api/client.ts'
import { track } from '../lib/analytics.ts'
import type { Country, RateRow } from '../api/types.ts'
import {
  buttonClass,
  hintClass,
  inputClass,
  labelClass,
  textLink,
} from './ui/styles.ts'

type Props = { country: Country; row: RateRow }

function SaveFactForm({ country, row }: Props) {
  // Unique ids, so two forms on one page (fact and comparison) never clash.
  const noteId = useId()
  const { user } = useAuth()
  const location = useLocation()
  const [note, setNote] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle',
  )
  const [error, setError] = useState('')

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return (
      <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-2">
          Sign in to save this fact to My Report.
        </p>
        <Link to={`/login?next=${next}`} className={buttonClass('secondary')}>
          Sign in to save
        </Link>
      </div>
    )
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setStatus('saving')
    try {
      // The server looks up the rate and source itself, so we only send
      // which fact (country + year) and the note.
      await createSavedFact({ countryCode: country.code, year: row.year, note })
      setNote('')
      setStatus('saved')
      track('fact_saved', { country: country.code })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
      setStatus('error')
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 border-t border-line pt-6">
      <label htmlFor={noteId} className={labelClass}>
        Note (optional)
      </label>
      <textarea
        id={noteId}
        value={note}
        maxLength={NOTE_MAX_LENGTH}
        rows={2}
        aria-describedby={`${noteId}-hint ${noteId}-count`}
        onChange={(e) => {
          setNote(e.target.value)
          if (status !== 'saving') setStatus('idle')
        }}
        className={`${inputClass} mt-2`}
      />
      <div className={`${hintClass} mt-2 flex justify-between gap-4`}>
        <p id={`${noteId}-hint`}>Don't include personal health information.</p>
        <p id={`${noteId}-count`} className="tabular-nums">
          {note.length}/{NOTE_MAX_LENGTH}
        </p>
      </div>
      <button
        type="submit"
        disabled={status === 'saving'}
        className={`${buttonClass('secondary')} mt-4`}
      >
        Save to My Report
      </button>
      <p aria-live="polite" className="mt-3 min-h-6 text-sm text-ink">
        {status === 'saved' && (
          <>
            Saved to My Report.{' '}
            <Link to="/my-report" className={textLink}>
              View My Report
            </Link>
          </>
        )}
        {status === 'error' && `Couldn't save: ${error}`}
      </p>
    </form>
  )
}

export default SaveFactForm
