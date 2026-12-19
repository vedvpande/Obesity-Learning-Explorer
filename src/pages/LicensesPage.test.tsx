import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../App.tsx'
import { OWID_SOURCE } from '../db/seedData.ts'
import LicensesPage from './LicensesPage.tsx'

function renderPage() {
  render(
    <MemoryRouter>
      <LicensesPage />
    </MemoryRouter>,
  )
}

test('renders the heading and the three credit sections', () => {
  renderPage()
  expect(
    screen.getByRole('heading', { level: 1, name: 'Licenses and credits' }),
  ).toBeInTheDocument()
  for (const name of ['Data', 'Fonts', 'The video tour'])
    expect(screen.getByRole('heading', { name })).toBeInTheDocument()
})

test('credits the data source with its license', () => {
  renderPage()
  expect(
    screen.getByText(
      (_, el) =>
        el?.textContent?.startsWith(`Every rate comes from ${OWID_SOURCE}.`) ===
          true && el.tagName === 'P',
    ),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Creative Commons BY 4.0 license' }),
  ).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/')
})

test('credits both fonts under the Open Font License', () => {
  renderPage()
  expect(screen.getByText('Inter, by The Inter Project Authors')).toBeVisible()
  expect(screen.getByText('Source Serif 4, by Adobe')).toBeVisible()
  expect(
    screen.getAllByRole('link', { name: 'SIL Open Font License 1.1' }),
  ).toHaveLength(2)
})

test('credits the SoundFont, keeps its sample caveat, and says no AI voice', () => {
  renderPage()
  const video = screen
    .getByRole('heading', { name: 'The video tour' })
    .closest('section') as HTMLElement
  expect(
    within(video).getByText(
      /GeneralUser GS v2\.0\.3 SoundFont by S\. Christian Collins/,
    ),
  ).toBeInTheDocument()
  expect(
    within(video).getByText(/cannot be fully sure where every sample started/),
  ).toBeInTheDocument()
  expect(within(video).getByText(/no AI voice was used/)).toBeInTheDocument()
})

test('is reachable at /licenses and linked from the footer', () => {
  render(
    <MemoryRouter initialEntries={['/licenses']}>
      <App />
    </MemoryRouter>,
  )
  expect(
    screen.getByRole('heading', { level: 1, name: 'Licenses and credits' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Licenses and credits' }),
  ).toHaveAttribute('href', '/licenses')
})
