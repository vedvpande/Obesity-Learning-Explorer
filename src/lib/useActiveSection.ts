import { useEffect, useState } from 'react'

// How far below the top of the window a heading counts as "being read".
// Matches the sticky header plus the headings' scroll-mt-24 (6rem = 96px),
// with a little room so a heading just jumped to via the contents counts.
export const ACTIVE_OFFSET = 120

// Picks the section being read: the last heading that has scrolled up to
// the offset line. Before the first heading, the first one. At the very
// bottom of the page, the last one (short final sections never reach the
// line). Pure, so it can be tested without a real browser.
export function pickActiveSection(
  sections: { id: string; top: number }[],
  offset: number,
  atBottom: boolean,
): string | null {
  const first = sections[0]
  const last = sections[sections.length - 1]
  if (!first || !last) return null
  if (atBottom) return last.id
  let active = first.id
  for (const s of sections) {
    if (s.top <= offset) active = s.id
  }
  return active
}

// Tracks which of the given heading ids is being read while the page scrolls.
export function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(ids[0] ?? null)
  const key = ids.join(' ')

  useEffect(() => {
    const list = key.split(' ')
    let frame = 0

    function update() {
      frame = 0
      const sections = list.flatMap((id) => {
        const el = document.getElementById(id)
        return el ? [{ id, top: el.getBoundingClientRect().top }] : []
      })
      const doc = document.documentElement
      const atBottom =
        doc.scrollHeight > window.innerHeight &&
        window.innerHeight + window.scrollY >= doc.scrollHeight - 2
      setActive(pickActiveSection(sections, ACTIVE_OFFSET, atBottom))
    }

    // At most one update per frame while scrolling.
    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [key])

  return active
}
