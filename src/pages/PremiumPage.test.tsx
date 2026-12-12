import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { ApiError, startCheckout } from '../api/client.ts'
import {
  ACTIVATION_POLL_MS,
  ACTIVATION_POLL_TRIES,
  goTo,
} from '../lib/premium.ts'
import { ANN, authValue } from '../test/authState.ts'
import WithAuth from '../test/WithAuth.tsx'
import PremiumPage from './PremiumPage.tsx'

vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>()
  return { ...actual, startCheckout: vi.fn() }
})

const STRIPE_URL = 'https://checkout.stripe.com/c/pay/cs_test_abc'
const premiumUser = { ...ANN, isPremium: true }

function renderAt(url = '/premium', auth = authValue('signedIn')) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <WithAuth value={auth}>
        <PremiumPage />
      </WithAuth>
    </MemoryRouter>,
  )
  return auth
}

let goToUrl: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  vi.mocked(startCheckout).mockReset().mockResolvedValue({ url: STRIPE_URL })
  goToUrl = vi.spyOn(goTo, 'url').mockImplementation(() => {})
})
afterEach(() => {
  goToUrl.mockRestore()
  vi.useRealTimers()
})

test('says clearly it is test mode, with the test card', () => {
  renderAt()
  expect(screen.getByRole('heading', { name: 'Premium' })).toBeInTheDocument()
  expect(screen.getByText(/Test mode only\./)).toBeInTheDocument()
  expect(screen.getByText(/no real money is ever taken/)).toBeInTheDocument()
  expect(screen.getByText('4242 4242 4242 4242')).toBeInTheDocument()
  expect(
    screen.getByText(/Every feature of the site stays free/),
  ).toBeInTheDocument()
})

test('signed out: a link to sign in, and no upgrade button', () => {
  renderAt('/premium', authValue('signedOut'))
  expect(
    screen.getByRole('link', { name: 'Sign in to upgrade' }),
  ).toHaveAttribute('href', '/login?next=%2Fpremium')
  expect(screen.queryByRole('button', { name: /Upgrade/ })).toBeNull()
})

test('signed in: the upgrade button opens Stripe Checkout', async () => {
  renderAt()
  const button = screen.getByRole('button', {
    name: 'Upgrade to Premium ($5, test)',
  })
  fireEvent.click(button)
  expect(
    await screen.findByRole('button', { name: 'Opening Stripe Checkout…' }),
  ).toBeDisabled()
  await vi.waitFor(() => expect(goToUrl).toHaveBeenCalledWith(STRIPE_URL))
  expect(startCheckout).toHaveBeenCalledTimes(1)
})

test('if checkout cannot start: shows the server’s message and lets them retry', async () => {
  vi.mocked(startCheckout).mockRejectedValueOnce(
    new ApiError(409, 'You already have Premium.'),
  )
  renderAt()
  fireEvent.click(screen.getByRole('button', { name: /Upgrade/ }))
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'You already have Premium.',
  )
  expect(screen.getByRole('button', { name: /Upgrade/ })).toBeEnabled()
  expect(goToUrl).not.toHaveBeenCalled()
})

test('Premium users see their status and no upgrade button', () => {
  renderAt('/premium', authValue('signedIn', { user: premiumUser }))
  expect(screen.getByText('You have Premium')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Upgrade/ })).toBeNull()
})

test('back after cancelling: no charge, and they can try again', () => {
  renderAt('/premium?checkout=cancelled')
  expect(
    screen.getByText('Checkout cancelled. You have not been charged.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Upgrade/ })).toBeInTheDocument()
})

test('back after paying, already Premium: thank you', () => {
  renderAt(
    '/premium?checkout=success',
    authValue('signedIn', { user: premiumUser }),
  )
  expect(
    screen.getByText('Thank you! You now have Premium.'),
  ).toBeInTheDocument()
})

test('back after paying, webhook not here yet: keeps checking, then explains', () => {
  vi.useFakeTimers()
  const auth = renderAt('/premium?checkout=success')
  expect(
    screen.getByText('Payment received. Switching on Premium…'),
  ).toBeInTheDocument()
  // No second payment button while we wait.
  expect(screen.queryByRole('button', { name: /Upgrade/ })).toBeNull()

  act(() => vi.advanceTimersByTime(ACTIVATION_POLL_MS * 3))
  expect(auth.refresh).toHaveBeenCalledTimes(3)

  act(() => vi.advanceTimersByTime(ACTIVATION_POLL_MS * ACTIVATION_POLL_TRIES))
  expect(auth.refresh).toHaveBeenCalledTimes(ACTIVATION_POLL_TRIES)
  expect(screen.getByText(/taking longer than usual/)).toBeInTheDocument()
})

describe('production build (VITE_APP_ENV=production)', () => {
  beforeEach(() => vi.stubEnv('VITE_APP_ENV', 'production'))
  afterEach(() => vi.unstubAllEnvs())

  test('says payments are not available, with no button or test card', () => {
    renderAt('/premium?checkout=success')
    expect(
      screen.getByText(/Payments are not available on this site/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText('4242 4242 4242 4242')).toBeNull()
    expect(screen.queryByText(/Payment received/)).toBeNull()
  })

  test('signed out: no sign-in-to-upgrade link either', () => {
    renderAt('/premium', authValue('signedOut'))
    expect(screen.queryByRole('link', { name: /upgrade/i })).toBeNull()
  })
})
