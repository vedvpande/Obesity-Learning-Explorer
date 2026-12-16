// End to end inside the app: real pages, real analytics module, real
// consent. Only PostHog itself is replaced, so we can see exactly what
// would be sent.
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import posthog from 'posthog-js'
import { MemoryRouter, Route, Routes } from 'react-router'
import { authValue } from '../test/authState.ts'
import WithAuth from '../test/WithAuth.tsx'
import ExplorePage from '../pages/ExplorePage.tsx'
import RankingsPage from '../pages/RankingsPage.tsx'
import { resetAnalyticsForTests, setConsent } from './analytics.ts'

vi.mock('posthog-js', () => ({
  default: {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
    reset: vi.fn(),
  },
}))
vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>()
  const testData = await import('../mocks/countries.ts')
  return {
    ...actual,
    fetchExploreData: vi.fn(testData.fetchExploreData),
    fetchRates: vi.fn(testData.fetchRates),
  }
})

function renderAt(url: string, auth = authValue('signedOut')) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <WithAuth value={auth}>
        <Routes>
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/rankings" element={<RankingsPage />} />
        </Routes>
      </WithAuth>
    </MemoryRouter>,
  )
}

async function chooseCountry(code: string) {
  fireEvent.change(await screen.findByLabelText('Country'), {
    target: { value: code },
  })
}

beforeEach(() => {
  resetAnalyticsForTests()
  window.localStorage.clear()
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test_key')
  vi.mocked(posthog.init).mockClear()
  vi.mocked(posthog.capture).mockClear()
  vi.mocked(posthog.identify).mockClear()
})
afterEach(() => {
  vi.unstubAllEnvs()
})

test('before consent: looking up a country sends nothing', async () => {
  renderAt('/explore')
  await chooseCountry('GBR')
  expect(await screen.findByText(/United Kingdom/, { selector: 'p' }))
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(posthog.init).not.toHaveBeenCalled()
  expect(posthog.capture).not.toHaveBeenCalled()
})

test('after consent: country_looked_up with only the country code', async () => {
  setConsent('granted')
  renderAt('/explore')
  await chooseCountry('GBR')
  await waitFor(() =>
    expect(posthog.capture).toHaveBeenCalledWith('country_looked_up', {
      country: 'GBR',
    }),
  )
  expect(posthog.capture).toHaveBeenCalledTimes(1)
})

test('signed in, the payload is exactly the same (no id, name or email)', async () => {
  setConsent('granted')
  renderAt('/explore', authValue('signedIn'))
  await chooseCountry('FRA')
  await waitFor(() =>
    expect(posthog.capture).toHaveBeenCalledWith('country_looked_up', {
      country: 'FRA',
    }),
  )
  expect(posthog.identify).not.toHaveBeenCalled()
})

test('sorting Rankings sends the column and direction, never a rate', async () => {
  setConsent('granted')
  renderAt('/rankings')
  fireEvent.click(await screen.findByRole('button', { name: /Rate 2022/ }))
  fireEvent.click(screen.getByRole('button', { name: /Rate 2022/ }))
  await waitFor(() => expect(posthog.capture).toHaveBeenCalledTimes(2))
  expect(vi.mocked(posthog.capture).mock.calls).toEqual([
    ['rankings_sorted', { sort_by: 'rate2022', direction: 'ascending' }],
    ['rankings_sorted', { sort_by: 'rate2022', direction: 'descending' }],
  ])
})
