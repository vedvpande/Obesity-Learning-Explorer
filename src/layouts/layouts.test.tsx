import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { fetchMe, signOut } from '../api/client.ts'
import App from '../App.tsx'

// The app asks GET /api/auth/me who is signed in; tests answer for it.
vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>()
  const testData = await import('../mocks/countries.ts')
  return {
    ...actual,
    fetchExploreData: vi.fn(testData.fetchExploreData),
    fetchRates: vi.fn(testData.fetchRates),
    fetchMe: vi.fn(),
    signOut: vi.fn(),
    listSavedFacts: vi.fn(() => Promise.resolve([])),
  }
})

const ANN = { name: 'Ann', email: 'ann@example.com' }

beforeEach(() => {
  vi.mocked(fetchMe).mockReset().mockResolvedValue(ANN)
  vi.mocked(signOut).mockReset().mockResolvedValue(undefined)
})

const DISCLAIMER =
  'For learning only. This site does not diagnose or give medical advice.'
const EMERGENCY = 'In an emergency, call your local emergency number.'
const HOME_HEADING = 'Understanding obesity through data and science.'

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <App />
    </MemoryRouter>,
  )
}

// [url, h1, nav label marked current (null = none)]
const publicPages = [
  ['/', HOME_HEADING, null],
  ['/explore', 'Look up a country', 'Explore'],
  ['/rankings', 'Rankings', 'Rankings'],
  ['/learn', 'Learn', 'Learn'],
  ['/about', 'About Obesity Learning Explorer', 'About'],
  ['/premium', 'Premium', null],
] as const

const everyLayout = [
  ...publicPages.map(([url, heading]) => [url, heading] as const),
  ['/login', 'Sign in'],
  ['/my-report', 'My Report'],
] as const

async function openAccountMenu() {
  const trigger = await screen.findByRole('button', { name: /account menu/ })
  fireEvent.click(trigger)
  return trigger
}

// --- Every layout ----------------------------------------------------------

test.each(everyLayout)(
  '%s has its heading, the disclaimer and the emergency line',
  async (url, heading) => {
    vi.mocked(fetchMe).mockResolvedValue(url === '/login' ? null : ANN)
    renderAt(url)
    const main = await screen.findByRole('main')
    expect(
      await within(main).findByRole('heading', { level: 1, name: heading }),
    ).toBeInTheDocument()
    const footer = screen.getByRole('contentinfo')
    expect(within(footer).getByText(DISCLAIMER)).toBeInTheDocument()
    expect(within(footer).getByText(EMERGENCY)).toBeInTheDocument()
  },
)

test.each(everyLayout)(
  '%s: "Skip to main content" is the first thing Tab reaches',
  async (url) => {
    vi.mocked(fetchMe).mockResolvedValue(url === '/login' ? null : ANN)
    const { container } = renderAt(url)
    await screen.findByRole('main')
    const first = container.querySelector('a[href], button, select, input')
    expect(first).toHaveTextContent('Skip to main content')
    expect(first).toHaveAttribute('href', '#main')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
  },
)

test.each(everyLayout)(
  '%s sets the browser tab title',
  async (url, heading) => {
    vi.mocked(fetchMe).mockResolvedValue(url === '/login' ? null : ANN)
    renderAt(url)
    await screen.findByRole('heading', { level: 1, name: heading })
    // usePageTitle sets the title in an effect, which can run just after the
    // heading appears, so wait for it (it failed once in CI without this).
    await waitFor(() => {
      expect(document.title).toContain('Obesity Learning Explorer')
      if (url !== '/') expect(document.title).toContain(heading)
    })
  },
)

// --- Public layout -----------------------------------------------------------

test.each(publicPages)(
  '%s marks only its own nav link as the current page',
  (url, _heading, label) => {
    renderAt(url)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    const current = within(nav)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.map((link) => link.textContent)).toEqual(
      label ? [label] : [],
    )
  },
)

test('public nav lists the public pages only', () => {
  renderAt('/')
  const nav = screen.getByRole('navigation', { name: 'Main' })
  expect(
    within(nav)
      .getAllByRole('link')
      .map((l) => l.textContent),
  ).toEqual(['Explore', 'Rankings', 'Learn', 'About'])
})

test('the phone menu button opens and closes the navigation', () => {
  renderAt('/')
  const button = screen.getByRole('button', { name: 'Menu' })
  const panel = document.getElementById(button.getAttribute('aria-controls')!)
  expect(panel).toContainElement(
    screen.getByRole('navigation', { name: 'Main' }),
  )
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(panel).toHaveClass('hidden')
  fireEvent.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  expect(panel).not.toHaveClass('hidden')
  // Choosing a page closes the menu.
  fireEvent.click(within(panel!).getByRole('link', { name: 'Learn' }))
  expect(button).toHaveAttribute('aria-expanded', 'false')
})

test('an unknown URL shows Page not found with a link home', () => {
  renderAt('/no-such-page')
  expect(
    screen.getByRole('heading', { level: 1, name: 'Page not found' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'Go to the home page' }),
  ).toHaveAttribute('href', '/')
  expect(screen.getByText(DISCLAIMER)).toBeInTheDocument()
})

test.each(publicPages)(
  '%s works signed out: no sign-in gate or redirect',
  async (url, heading) => {
    vi.mocked(fetchMe).mockResolvedValue(null)
    renderAt(url)
    expect(
      await screen.findByRole('link', { name: 'Sign in' }),
    ).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(
      within(main).getByRole('heading', { level: 1, name: heading }),
    ).toBeInTheDocument()
    expect(
      within(main).queryByText(/sign in to (see|continue)/i),
    ).not.toBeInTheDocument()
  },
)

test('signed out: the header links to the login page and back to this page', async () => {
  vi.mocked(fetchMe).mockResolvedValue(null)
  renderAt('/explore?country=GBR')
  expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute(
    'href',
    '/login?next=%2Fexplore%3Fcountry%3DGBR',
  )
  expect(screen.queryByText(/demo/i)).not.toBeInTheDocument()
})

// --- Account menu --------------------------------------------------------------

test('signed in: the account menu shows my name, My Report and Sign out', async () => {
  renderAt('/')
  const trigger = await openAccountMenu()
  expect(trigger).toHaveTextContent('Ann')
  expect(trigger).toHaveAttribute('aria-expanded', 'true')
  const panel = document.getElementById(trigger.getAttribute('aria-controls')!)!
  expect(within(panel).getByText('ann@example.com')).toBeInTheDocument()
  expect(
    within(panel).getByRole('link', { name: 'My Report' }),
  ).toHaveAttribute('href', '/my-report')

  fireEvent.click(within(panel).getByRole('button', { name: 'Sign out' }))
  expect(
    await screen.findByRole('link', { name: 'Sign in' }),
  ).toBeInTheDocument()
  expect(signOut).toHaveBeenCalledTimes(1)
})

test('the account menu closes with Escape and returns focus to its button', async () => {
  renderAt('/')
  const trigger = await openAccountMenu()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(trigger).toHaveAttribute('aria-expanded', 'false')
  expect(trigger).toHaveFocus()
})

test('signed in with Premium: the account menu says Premium', async () => {
  vi.mocked(fetchMe).mockResolvedValue({ ...ANN, isPremium: true })
  renderAt('/')
  const trigger = await openAccountMenu()
  const panel = document.getElementById(trigger.getAttribute('aria-controls')!)!
  expect(within(panel).getByText('Premium')).toBeVisible()
  expect(
    within(panel).queryByRole('link', { name: 'Support the project' }),
  ).toBeNull()
})

test('signed in without Premium: no Premium label, offers support instead', async () => {
  vi.mocked(fetchMe).mockResolvedValue({ ...ANN, isPremium: false })
  renderAt('/')
  const trigger = await openAccountMenu()
  const panel = document.getElementById(trigger.getAttribute('aria-controls')!)!
  expect(within(panel).queryByText('Premium')).toBeNull()
  expect(
    within(panel).getByRole('link', { name: 'Support the project' }),
  ).toHaveAttribute('href', '/premium')
})

test('production build: no Premium label or links anywhere (Stripe is a sandbox)', async () => {
  vi.stubEnv('VITE_APP_ENV', 'production')
  vi.mocked(fetchMe).mockResolvedValue({ ...ANN, isPremium: true })
  renderAt('/')
  const trigger = await openAccountMenu()
  const panel = document.getElementById(trigger.getAttribute('aria-controls')!)!
  expect(within(panel).queryByText('Premium')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Support the project' })).toBeNull()
  expect(document.querySelector('a[href="/premium"]')).not.toBeInTheDocument()
  vi.unstubAllEnvs()
})

test('production build, not Premium: still no link to pay', async () => {
  vi.stubEnv('VITE_APP_ENV', 'production')
  vi.mocked(fetchMe).mockResolvedValue({ ...ANN, isPremium: false })
  renderAt('/')
  await openAccountMenu()
  expect(document.querySelector('a[href="/premium"]')).not.toBeInTheDocument()
  vi.unstubAllEnvs()
})

// --- Auth layout -----------------------------------------------------------------

test('/login uses the sign-in layout: no public nav, a way back to the site', async () => {
  vi.mocked(fetchMe).mockResolvedValue(null)
  renderAt('/login')
  await screen.findByRole('heading', { level: 1, name: 'Sign in' })
  expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull()
  expect(
    screen.getByRole('link', { name: 'Back to the site' }),
  ).toHaveAttribute('href', '/')
  expect(
    screen.getByRole('complementary', { name: 'About this site' }),
  ).toHaveTextContent('What a saved fact contains')
})

// --- App layout --------------------------------------------------------------------

test('/my-report uses the app layout: workspace nav and breadcrumb, no public nav', async () => {
  renderAt('/my-report')
  await screen.findByRole('heading', { level: 1, name: 'My Report' })
  expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull()
  const workspace = screen.getByRole('navigation', { name: 'Workspace' })
  expect(
    within(workspace).getByRole('link', { name: 'My Report' }),
  ).toHaveAttribute('aria-current', 'page')
  const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
  expect(within(crumbs).getByRole('link', { name: 'Home' })).toHaveAttribute(
    'href',
    '/',
  )
  expect(within(crumbs).getByText('My Report')).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('signed out: /my-report redirects to the login page', async () => {
  vi.mocked(fetchMe).mockResolvedValue(null)
  renderAt('/my-report')
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Sign in' }),
  ).toBeInTheDocument()
})
