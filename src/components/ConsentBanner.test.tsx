import { fireEvent, render, screen } from '@testing-library/react'
import posthog from 'posthog-js'
import { CONSENT_KEY, resetAnalyticsForTests } from '../lib/analytics.ts'
import { ConsentBanner, ConsentSettingsButton } from './ConsentBanner.tsx'

vi.mock('posthog-js', () => ({
  default: {
    init: vi.fn(),
    capture: vi.fn(),
    opt_in_capturing: vi.fn(),
    opt_out_capturing: vi.fn(),
    reset: vi.fn(),
  },
}))

function renderBanner() {
  return render(
    <>
      <ConsentSettingsButton />
      <ConsentBanner />
    </>,
  )
}

beforeEach(() => {
  resetAnalyticsForTests()
  window.localStorage.clear()
  vi.stubEnv('VITE_POSTHOG_KEY', 'phc_test_key')
  vi.mocked(posthog.init).mockClear()
})
afterEach(() => {
  vi.unstubAllEnvs()
})

test('asks on the first visit, with two equally easy buttons', () => {
  renderBanner()
  expect(
    screen.getByRole('heading', { name: 'Help us improve the site?' }),
  ).toBeInTheDocument()
  expect(screen.getByText(/never your name, email, notes or any health/i))
  expect(screen.getByRole('button', { name: 'Allow' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'No thanks' })).toBeInTheDocument()
  // No footer link until a choice has been made.
  expect(screen.queryByRole('button', { name: /Analytics choice/ })).toBeNull()
})

test('"Allow" saves the choice, hides the banner and starts PostHog', async () => {
  renderBanner()
  fireEvent.click(screen.getByRole('button', { name: 'Allow' }))
  expect(window.localStorage.getItem(CONSENT_KEY)).toBe('granted')
  expect(screen.queryByRole('heading', { name: /Help us/ })).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Analytics choice: allowed' }),
  ).toBeInTheDocument()
  await vi.waitFor(() => expect(posthog.init).toHaveBeenCalledTimes(1))
})

test('"No thanks" saves the choice and never starts PostHog', async () => {
  renderBanner()
  fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
  expect(window.localStorage.getItem(CONSENT_KEY)).toBe('denied')
  expect(screen.queryByRole('heading', { name: /Help us/ })).toBeNull()
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(posthog.init).not.toHaveBeenCalled()
})

test('the footer link reopens the choice so it can be changed', () => {
  window.localStorage.setItem(CONSENT_KEY, 'granted')
  renderBanner()
  expect(screen.queryByRole('heading', { name: /Help us/ })).toBeNull()
  fireEvent.click(
    screen.getByRole('button', { name: 'Analytics choice: allowed' }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
  expect(window.localStorage.getItem(CONSENT_KEY)).toBe('denied')
  expect(
    screen.getByRole('button', { name: 'Analytics choice: not allowed' }),
  ).toBeInTheDocument()
})

test('without a PostHog key there is no banner and no link', () => {
  vi.stubEnv('VITE_POSTHOG_KEY', '')
  const { container } = renderBanner()
  expect(container).toBeEmptyDOMElement()
})
