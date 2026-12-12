import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import {
  ApiError,
  deleteSavedFact,
  listSavedFacts,
  updateSavedFactNote,
} from '../api/client.ts'
import type { SavedFact } from '../api/types.ts'
import { useAuth } from '../auth/auth.ts'
import { Loading, LoadError } from '../components/ui/DataState.tsx'
import Icon from '../components/ui/Icon.tsx'
import PageHeader from '../components/ui/PageHeader.tsx'
import {
  buttonClass,
  hintClass,
  inputClass,
  labelClass,
  textLink,
} from '../components/ui/styles.ts'
import { track } from '../lib/analytics.ts'
import { buildCitation, buildCitationList } from '../lib/facts.ts'
import { NOTE_MAX_LENGTH } from '../lib/savedFactInput.ts'

function MyReportPage() {
  // RequireAuth makes sure we're signed in before this page shows.
  const { user, refresh } = useAuth()
  const [facts, setFacts] = useState<SavedFact[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    if (!user) return
    let cancelled = false
    listSavedFacts().then(
      (list) => {
        if (cancelled) return
        setFacts(list)
        track('report_viewed', { fact_count: list.length })
      },
      (err: unknown) => {
        if (cancelled) return
        // Session ended (e.g. after 7 days): update the sign-in state, and
        // RequireAuth sends the user to the login page.
        if (err instanceof ApiError && err.status === 401) void refresh()
        else setLoadFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [user, attempt, refresh])

  function retry() {
    setLoadFailed(false)
    setFacts(null)
    setAttempt((n) => n + 1)
  }

  async function handleDelete(fact: SavedFact) {
    try {
      await deleteSavedFact(fact.id)
      setFacts((list) => list?.filter((f) => f.id !== fact.id) ?? null)
      setMessage(`Deleted ${fact.countryName}, ${fact.year}.`)
      track('fact_deleted')
    } catch {
      setMessage("Couldn't delete that fact. Try again.")
    }
  }

  function startEdit(fact: SavedFact) {
    setEditingId(fact.id)
    setDraft(fact.note)
    setMessage('')
  }

  async function handleSaveNote(e: FormEvent, fact: SavedFact) {
    e.preventDefault()
    try {
      const { note } = await updateSavedFactNote(fact.id, draft)
      setFacts(
        (list) =>
          list?.map((f) => (f.id === fact.id ? { ...f, note } : f)) ?? null,
      )
      setEditingId(null)
      setMessage(`Note saved for ${fact.countryName}, ${fact.year}.`)
      track('note_edited')
    } catch (err) {
      setMessage(
        `Couldn't save the note: ${err instanceof Error ? err.message : 'try again.'}`,
      )
    }
  }

  async function handleCopyAll() {
    try {
      await navigator.clipboard.writeText(buildCitationList(facts ?? []))
      setMessage(`Copied ${facts?.length ?? 0} citations.`)
      track('fact_copied', { source: 'report', fact_count: facts?.length ?? 0 })
    } catch {
      setMessage("Couldn't copy. Select the citations and copy them yourself.")
    }
  }

  return (
    <div className="mx-auto w-full max-w-page px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <PageHeader
        variant="app"
        title="My Report"
        lead="Facts you have saved, with their sources, ready to cite."
      />

      <div className="mt-8">
        {user && loadFailed && (
          <LoadError
            message="Couldn't load your saved facts."
            onRetry={retry}
          />
        )}

        {user && !loadFailed && facts === null && (
          <Loading label="Loading your saved facts…" />
        )}

        {user && facts?.length === 0 && (
          <div className="rounded-lg border border-dashed border-line-strong px-6 py-12 text-center">
            <Icon name="note" size={24} className="mx-auto text-ink-3" />
            <p className="mt-3 text-ink">
              You haven't saved any facts yet.{' '}
              <Link to="/explore" className={textLink}>
                Look up a country
              </Link>{' '}
              and choose "Save to My Report".
            </p>
          </div>
        )}

        {user && facts && facts.length > 0 && (
          <section
            aria-labelledby="facts-heading"
            className="rounded-lg border border-line bg-surface shadow-sm"
          >
            <div className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <h2 id="facts-heading" className="text-lg font-semibold text-ink">
                Saved facts{' '}
                <span className="font-normal text-ink-2 tabular-nums">
                  ({facts.length})
                </span>
              </h2>
              <button
                type="button"
                onClick={handleCopyAll}
                className={buttonClass('primary')}
              >
                <Icon name="copy" size={16} />
                Copy all citations
              </button>
            </div>

            <ul className="divide-y divide-line">
              {facts.map((fact, i) => (
                <li
                  key={fact.id}
                  className="grid grid-cols-[2rem_1fr] gap-x-3 px-4 py-5 sm:px-6"
                >
                  <span
                    aria-hidden="true"
                    className="pt-0.5 font-serif text-sm font-semibold text-ink-2 tabular-nums"
                  >
                    [{i + 1}]
                  </span>
                  <div className="min-w-0">
                    <p className="leading-7 text-ink">{buildCitation(fact)}</p>

                    {editingId === fact.id ? (
                      <form
                        onSubmit={(e) => handleSaveNote(e, fact)}
                        className="mt-4"
                      >
                        <label
                          htmlFor={`note-${fact.id}`}
                          className={labelClass}
                        >
                          Note for {fact.countryName}, {fact.year}
                        </label>
                        <textarea
                          id={`note-${fact.id}`}
                          value={draft}
                          maxLength={NOTE_MAX_LENGTH}
                          rows={2}
                          aria-describedby={`note-${fact.id}-hint`}
                          onChange={(e) => setDraft(e.target.value)}
                          className={`${inputClass} mt-2`}
                        />
                        <p
                          id={`note-${fact.id}-hint`}
                          className={`${hintClass} mt-2`}
                        >
                          Don't include personal health information.{' '}
                          {draft.length}/{NOTE_MAX_LENGTH}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="submit"
                            className={buttonClass('primary', 'sm')}
                          >
                            Save note
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className={buttonClass('secondary', 'sm')}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        {fact.note && (
                          <p className="mt-2 border-l-2 border-line pl-3 text-sm text-ink-2">
                            Note: {fact.note}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(fact)}
                            aria-label={`Edit note for ${fact.countryName}, ${fact.year}`}
                            className={`${buttonClass('quiet', 'sm')} -ml-3`}
                          >
                            <Icon name="note" size={16} />
                            Edit note
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(fact)}
                            aria-label={`Delete ${fact.countryName}, ${fact.year}`}
                            className={`${buttonClass('quiet', 'sm')} hover:text-danger`}
                          >
                            <Icon name="trash" size={16} />
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p aria-live="polite" className="mt-4 min-h-6 text-sm text-ink">
          {message}
        </p>
      </div>
    </div>
  )
}

export default MyReportPage
