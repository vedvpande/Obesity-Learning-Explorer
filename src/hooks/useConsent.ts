import { useSyncExternalStore } from 'react'
import { getConsentState, subscribeConsent } from '../lib/analytics.ts'

// The visitor's analytics choice, kept in step across the whole page.
export function useConsent() {
  return useSyncExternalStore(subscribeConsent, getConsentState)
}
