import { useEffect } from 'react'

const SITE = 'Obesity Learning Explorer'

// Sets the browser tab title, so each page is announced by name when a
// screen reader user moves between pages.
export function usePageTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} · ${SITE}` : SITE
  }, [page])
}
