import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import LandingPage from './LandingPage.tsx'

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>()
  const testData = await import('../mocks/countries.ts')
  return {
    ...actual,
    fetchExploreData: vi.fn(testData.fetchExploreData),
    fetchRates: vi.fn(testData.fetchRates),
  }
})

function renderPage() {
  return render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )
}

test('leads with the headline and two actions to real pages', () => {
  renderPage()
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Understanding obesity through data and science.',
    }),
  ).toBeInTheDocument()
  expect(
    screen.getAllByRole('link', { name: /Explore the Data/ })[0],
  ).toHaveAttribute('href', '/explore')
  expect(
    screen.getAllByRole('link', { name: 'Start Learning' })[0],
  ).toHaveAttribute('href', '/learn')
})

test('sections follow the brief, in order', () => {
  renderPage()
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    'Trustworthy numbers for school work, in one place.',
    'See it in action.',
    'How adult obesity rates shifted between 1990 and 2022.',
    'Read the numbers with care.',
    'Where the numbers come from.',
    'Start with your own country.',
  ])
})

test('the chart summary is computed from the loaded data', async () => {
  renderPage()
  expect(
    await screen.findByText(/Across 8 countries, the median rate went from/),
  ).toHaveTextContent('It rose in 8 countries and fell in 0.')
  expect(
    screen.getByRole('img', { name: /Dot chart of 8 countries/ }),
  ).toBeInTheDocument()
})

test('the chart highlights the United States first, and can change', async () => {
  renderPage()
  const select = await screen.findByLabelText('Highlight a country')
  expect(select).toHaveValue('USA')
  expect(
    screen.getByRole('img', { name: /United States is highlighted/ }),
  ).toBeInTheDocument()
  fireEvent.change(select, { target: { value: 'JPN' } })
  expect(screen.getByText(/2\.1% in 1990 → 4\.9% in 2022/)).toBeInTheDocument()
})

test('largest increases table lists the top five and links each country', async () => {
  renderPage()
  const table = await screen.findByRole('table')
  const rows = within(table).getAllByRole('row').slice(1)
  expect(rows.map((r) => within(r).getByRole('link').textContent)).toEqual([
    'United States',
    'Australia',
    'Brazil',
    'United Kingdom',
    'France',
  ])
  expect(within(rows[0]!).getByRole('link')).toHaveAttribute(
    'href',
    '/explore?country=USA',
  )
  expect(within(rows[0]!).getAllByRole('cell')[1]).toHaveTextContent('+22.1')
})

test('makes no claims about features that do not exist yet', () => {
  const { container } = renderPage()
  expect(container).not.toHaveTextContent(
    /side by side on one chart|testimonial|trusted by|award/i,
  )
})
