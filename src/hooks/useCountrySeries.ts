import { useCallback, useEffect, useState } from 'react'
import { fetchRates } from '../api/client.ts'
import type { CountrySeries } from '../api/types.ts'

export type SeriesState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: CountrySeries }

// Loads one country's rate for every year from GET /api/rates. An empty code
// loads nothing. A reply for a country that is no longer chosen is ignored.
export function useCountrySeries(code: string) {
  const [result, setResult] = useState<{
    key: string
    state: SeriesState
  }>({ key: '', state: { status: 'idle' } })
  const [attempt, setAttempt] = useState(0)
  const key = code ? `${code}#${attempt}` : ''

  useEffect(() => {
    if (!code) return
    let cancelled = false
    fetchRates(code).then(
      (data) => {
        if (!cancelled) setResult({ key, state: { status: 'ready', data } })
      },
      () => {
        if (!cancelled) setResult({ key, state: { status: 'error' } })
      },
    )
    return () => {
      cancelled = true
    }
  }, [code, key])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  // Until the reply for the current code arrives, it is loading.
  const state: SeriesState = !code
    ? { status: 'idle' }
    : result.key === key
      ? result.state
      : { status: 'loading' }
  return { ...state, retry }
}
