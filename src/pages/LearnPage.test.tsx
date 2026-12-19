import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { OWID_SOURCE } from '../db/seedData.ts'
import LearnPage, { SUPPORT_URL } from './LearnPage.tsx'

function renderPage() {
  return render(
    <MemoryRouter>
      <LearnPage />
    </MemoryRouter>,
  )
}

test('has one h1 and the section headings in order', () => {
  renderPage()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    'What does "obesity rate" mean?',
    'Common causes',
    'How to cite this data',
    'Need support?',
  ])
  expect(screen.queryByRole('heading', { level: 3 })).not.toBeInTheDocument()
})

test('explains the rate is about adults and populations, not individuals', () => {
  renderPage()
  const section = screen
    .getByRole('heading', { name: 'What does "obesity rate" mean?' })
    .closest('section')!
  expect(section).toHaveTextContent('adults (aged 18 and over)')
  expect(section).toHaveTextContent('It is not a test for any one person')
})

test('lists several causes using person-first language', () => {
  renderPage()
  const section = screen
    .getByRole('heading', { name: 'Common causes' })
    .closest('section')!
  expect(
    within(section).getAllByRole('listitem').length,
  ).toBeGreaterThanOrEqual(5)
  expect(section).toHaveTextContent('people with obesity')
})

test('the citation example has country, year, rate and source', () => {
  renderPage()
  expect(screen.getByTestId('citation-example')).toHaveTextContent(
    `In 2022, 40.4% of adults (18+) in United States had obesity. Source: ${OWID_SOURCE}.`,
  )
})

test('the support link opens safely in a new tab', () => {
  renderPage()
  const link = screen.getByRole('link', {
    name: /^Get support from NEDA, the US eating disorder charity \(opens in a new tab\)$/,
  })
  expect(SUPPORT_URL).toBe('https://www.nationaleatingdisorders.org/')
  expect(link).toHaveAttribute('href', SUPPORT_URL)
  expect(
    screen.getByText(
      'Outside the US, talk to a trusted adult, a school counsellor or a doctor.',
    ),
  ).toBeInTheDocument()
  expect(screen.queryByText(/Beat|988/)).not.toBeInTheDocument()
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  expect(link).toHaveAccessibleName(/opens in a new tab/)
})

test('link text makes sense out of context', () => {
  renderPage()
  for (const link of screen.getAllByRole('link')) {
    expect(link.textContent?.trim()).not.toMatch(
      /^(click here|here|read more|more|link)$/i,
    )
  }
})

test('contains no diet, calorie or weight-loss advice', () => {
  const { container } = renderPage()
  expect(container).not.toHaveTextContent(
    /calorie|diet plan|lose weight|weight loss|ideal weight/i,
  )
})

// jsdom has no layout, so give each heading a position on screen.
function placeHeadings(tops: Record<string, number>) {
  return vi
    .spyOn(Element.prototype, 'getBoundingClientRect')
    .mockImplementation(function (this: Element) {
      return { top: tops[this.id] ?? 0 } as DOMRect
    })
}

test('"On this page" marks the section being read as you scroll', async () => {
  const tops = {
    'meaning-heading': 200,
    'causes-heading': 900,
    'cite-heading': 1600,
    'support-heading': 2300,
  }
  const spy = placeHeadings(tops)
  renderPage()
  const nav = screen.getByRole('navigation', { name: 'On this page' })
  const link = (name: string) => within(nav).getByRole('link', { name })
  const current = () =>
    within(nav)
      .getAllByRole('link')
      .filter((l) => l.getAttribute('aria-current') === 'location')
      .map((l) => l.textContent)

  // At the top of the page, the first section is the one being read.
  expect(current()).toEqual(['What “obesity rate” means'])

  // Scroll so "Common causes" passes the top of the window.
  Object.assign(tops, {
    'meaning-heading': -500,
    'causes-heading': 80,
    'cite-heading': 800,
  })
  fireEvent.scroll(window)
  await waitFor(() => expect(current()).toEqual(['Common causes']))
  expect(link('Common causes')).toHaveClass('font-semibold')
  expect(link('How to cite this data')).not.toHaveAttribute('aria-current')
  spy.mockRestore()
})
