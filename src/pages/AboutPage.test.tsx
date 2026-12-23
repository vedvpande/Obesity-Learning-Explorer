import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../App.tsx'
import { OWID_SOURCE } from '../db/seedData.ts'
import AboutPage from './AboutPage.tsx'

function renderPage() {
  render(
    <MemoryRouter>
      <AboutPage />
    </MemoryRouter>,
  )
}

test('renders the About heading', () => {
  renderPage()
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'About Obesity Learning Explorer',
    }),
  ).toBeInTheDocument()
})

test('explains what the app is and that it is a learning project', () => {
  renderPage()
  expect(
    screen.getByRole('heading', { name: 'What this app is' }),
  ).toBeInTheDocument()
  expect(
    screen.getByRole('heading', { name: 'A learning project' }),
  ).toBeInTheDocument()
  expect(screen.getByText(/built as a learning project/)).toBeInTheDocument()
})

test('describes the data section and that it saves no health information', () => {
  renderPage()
  expect(screen.getByRole('heading', { name: 'Data' })).toBeInTheDocument()
  expect(
    screen.getByText(/never personal health information/),
  ).toBeInTheDocument()
})

test('shows the disclaimer', () => {
  renderPage()
  expect(
    screen.getByText(
      'For learning only. This site does not diagnose or give medical advice.',
    ),
  ).toBeInTheDocument()
})

test('explains the source and method, and links to how to cite', () => {
  renderPage()
  expect(
    screen.getByRole('heading', { name: 'Sources and method' }),
  ).toBeInTheDocument()
  expect(screen.getByText(OWID_SOURCE)).toBeInTheDocument()
  expect(screen.getByText(/BMI\) of 30 or more/)).toBeInTheDocument()
  expect(
    screen.getByRole('link', { name: 'how to cite this data' }),
  ).toHaveAttribute('href', '/learn#cite-heading')
})

test('is reachable at /about', () => {
  render(
    <MemoryRouter initialEntries={['/about']}>
      <App />
    </MemoryRouter>,
  )
  expect(
    screen.getByRole('heading', { name: 'About Obesity Learning Explorer' }),
  ).toBeInTheDocument()
})

test('landing page links to About', () => {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute(
    'href',
    '/about',
  )
})
