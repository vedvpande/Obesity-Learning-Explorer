import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import * as client from '../api/client.ts'
import * as mocks from '../mocks/countries.ts'
import ExplorePage from './ExplorePage.tsx'

// The page loads data through the API client; tests give it fixed test data.
vi.mock('../api/client.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client.ts')>()
  const testData = await import('../mocks/countries.ts')
  return {
    ...actual,
    fetchExploreData: vi.fn(testData.fetchExploreData),
    fetchRates: vi.fn(testData.fetchRates),
  }
})

const { SOURCE } = mocks

function LocationProbe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname + location.search}</p>
}

function renderAt(url = '/explore') {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/explore" element={<ExplorePage />} />
      </Routes>
      <LocationProbe />
    </MemoryRouter>,
  )
}

function mockClipboard(writeText: (text: string) => Promise<void>) {
  const fn = vi.fn(writeText)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: fn },
    configurable: true,
  })
  return fn
}

afterEach(() => {
  vi.mocked(client.fetchExploreData).mockClear()
  vi.mocked(client.fetchRates).mockClear()
})

test('shows a loading state, then a labelled Country dropdown in alphabetical order', async () => {
  renderAt()
  expect(screen.getByText('Loading data…')).toBeInTheDocument()

  const select = await screen.findByLabelText('Country')
  const names = within(select)
    .getAllByRole('option')
    .slice(1)
    .map((o) => o.textContent)
  expect(names).toEqual([...names].sort((a, b) => a!.localeCompare(b!)))
  expect(names).toHaveLength(mocks.countries.length)
})

test.each([
  ['GBR', 'United Kingdom', 26.9],
  ['FRA', 'France', 17.2],
  ['USA', 'United States', 41.6],
  ['JPN', 'Japan', 4.9],
  ['NGA', 'Nigeria', 9.8],
])('choosing %s shows the matching fact sentence', async (code, name, rate) => {
  renderAt()
  fireEvent.change(await screen.findByLabelText('Country'), {
    target: { value: code },
  })
  expect(screen.getByTestId('fact')).toHaveTextContent(
    `In 2022, ${rate}% of adults (18+) in ${name} had obesity. Source: ${SOURCE}.`,
  )
})

test('choosing a country updates the URL', async () => {
  renderAt()
  fireEvent.change(await screen.findByLabelText('Country'), {
    target: { value: 'FRA' },
  })
  expect(screen.getByTestId('location')).toHaveTextContent(
    '/explore?country=FRA',
  )
})

test('opening ?country=GBR pre-selects the country', async () => {
  renderAt('/explore?country=GBR')
  expect(await screen.findByLabelText('Country')).toHaveValue('GBR')
  expect(screen.getByTestId('fact')).toHaveTextContent('United Kingdom')
})

test('an unknown country code selects nothing', async () => {
  renderAt('/explore?country=XXX')
  expect(await screen.findByLabelText('Country')).toHaveValue('')
  expect(screen.queryByTestId('fact')).not.toBeInTheDocument()
})

test('Copy this fact copies the sentence and announces "Copied"', async () => {
  const writeText = mockClipboard(() => Promise.resolve())
  renderAt('/explore?country=GBR')
  fireEvent.click(
    await screen.findByRole('button', { name: /^Copy this fact/ }),
  )

  expect(await screen.findByText('Copied')).toHaveAttribute(
    'aria-live',
    'polite',
  )
  const copied = writeText.mock.calls[0]![0]
  expect(copied).toBe(
    `In 2022, 26.9% of adults (18+) in United Kingdom had obesity. Source: ${SOURCE}.`,
  )
})

test('shows a clear message when copying fails', async () => {
  mockClipboard(() => Promise.reject(new Error('denied')))
  renderAt('/explore?country=GBR')
  fireEvent.click(
    await screen.findByRole('button', { name: /^Copy this fact/ }),
  )
  expect(
    await screen.findByText(
      "Couldn't copy. Select the sentence and copy it yourself.",
    ),
  ).toBeInTheDocument()
})

test('shows an error state and recovers with Try again', async () => {
  vi.mocked(client.fetchExploreData).mockRejectedValueOnce(new Error('down'))
  renderAt()

  expect(await screen.findByRole('alert')).toHaveTextContent(
    "Couldn't load data. Try again.",
  )
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByLabelText('Country')).toBeInTheDocument()
})

describe('edge cases', () => {
  test('choosing the placeholder clears the fact and removes ?country', async () => {
    renderAt('/explore?country=GBR')
    const select = await screen.findByLabelText('Country')
    expect(screen.getByTestId('fact')).toBeInTheDocument()

    fireEvent.change(select, { target: { value: '' } })
    expect(select).toHaveValue('')
    expect(screen.queryByTestId('fact')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /^Copy this fact/ }),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/explore$/)
  })

  test('changing country clears an old "Copied" message', async () => {
    mockClipboard(() => Promise.resolve())
    renderAt('/explore?country=GBR')
    fireEvent.click(
      await screen.findByRole('button', { name: /^Copy this fact/ }),
    )
    expect(await screen.findByText('Copied')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Country'), {
      target: { value: 'FRA' },
    })
    expect(screen.queryByText('Copied')).not.toBeInTheDocument()
  })

  test('an empty ?country= param selects nothing and shows no fact', async () => {
    renderAt('/explore?country=')
    expect(await screen.findByLabelText('Country')).toHaveValue('')
    expect(screen.queryByTestId('fact')).not.toBeInTheDocument()
  })

  test('a lowercase code ?country=gbr is not matched (codes are case-sensitive)', async () => {
    renderAt('/explore?country=gbr')
    expect(await screen.findByLabelText('Country')).toHaveValue('')
    expect(screen.queryByTestId('fact')).not.toBeInTheDocument()
  })

  test('an empty countries list shows only the placeholder', async () => {
    vi.mocked(client.fetchExploreData).mockResolvedValueOnce({
      countries: [],
      rates: [],
    })
    renderAt('/explore?country=GBR')
    const select = await screen.findByLabelText('Country')
    const options = within(select).getAllByRole('option')
    expect(options).toHaveLength(1)
    expect(options[0]).toHaveTextContent('Choose a country')
    expect(select).toHaveValue('')
    expect(screen.queryByTestId('fact')).not.toBeInTheDocument()
  })

  test('a country with no rate rows shows no fact and no copy button', async () => {
    vi.mocked(client.fetchExploreData).mockResolvedValueOnce({
      countries: [...mocks.countries, { code: 'ZZZ', name: 'Nodataland' }],
      rates: mocks.rates,
    })
    renderAt('/explore?country=ZZZ')
    expect(await screen.findByLabelText('Country')).toHaveValue('ZZZ')
    expect(screen.queryByTestId('fact')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /^Copy this fact/ }),
    ).not.toBeInTheDocument()
  })

  test.each([
    ['NaN', Number.NaN],
    ['negative', -2],
    ['over 100', 120],
  ])(
    'a %s rate shows "No data" with nothing to copy or save',
    async (_label, ratePercent) => {
      vi.mocked(client.fetchExploreData).mockResolvedValueOnce({
        countries: [{ code: 'TST', name: 'Testland' }],
        rates: [{ countryCode: 'TST', year: 2022, ratePercent, source: 'S' }],
      })
      renderAt('/explore?country=TST')
      expect(await screen.findByTestId('fact')).toHaveTextContent(
        'Testland, 2022: No data.',
      )
      expect(
        screen.queryByRole('button', { name: /^Copy this fact/ }),
      ).not.toBeInTheDocument()
      expect(screen.queryByText(/save this fact/i)).not.toBeInTheDocument()
    },
  )

  test('a very long country name and source are shown and copied in full', async () => {
    const name = 'The Very Long Name Republic of '.repeat(20) + 'Longland'
    const source = 'An extremely long citation. '.repeat(100).trim()
    vi.mocked(client.fetchExploreData).mockResolvedValueOnce({
      countries: [{ code: 'LNG', name }],
      rates: [{ countryCode: 'LNG', year: 2022, ratePercent: 12.3, source }],
    })
    const writeText = mockClipboard(() => Promise.resolve())
    renderAt('/explore?country=LNG')

    const expected = `In 2022, 12.3% of adults (18+) in ${name} had obesity. Source: ${source}.`
    expect(await screen.findByTestId('fact')).toHaveTextContent(expected, {
      normalizeWhitespace: false,
    })
    fireEvent.click(screen.getByRole('button', { name: /^Copy this fact/ }))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(expected)
  })

  test('shows the failure message when navigator.clipboard is missing', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    })
    renderAt('/explore?country=GBR')
    fireEvent.click(
      await screen.findByRole('button', { name: /^Copy this fact/ }),
    )
    expect(
      await screen.findByText(
        "Couldn't copy. Select the sentence and copy it yourself.",
      ),
    ).toBeInTheDocument()
  })

  test('Try again still works after a second failure', async () => {
    vi.mocked(client.fetchExploreData)
      .mockRejectedValueOnce(new Error('down'))
      .mockRejectedValueOnce(new Error('still down'))
    renderAt('/explore?country=GBR')

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() =>
      expect(client.fetchExploreData).toHaveBeenCalledTimes(2),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load data. Try again.",
    )

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByLabelText('Country')).toHaveValue('GBR')
    expect(screen.getByTestId('fact')).toHaveTextContent('United Kingdom')
    expect(client.fetchExploreData).toHaveBeenCalledTimes(3)
  })
})

describe('trend chart', () => {
  test('choosing a country shows its trend chart from /api/rates', async () => {
    renderAt('/explore?country=GBR')
    expect(
      await screen.findByRole('heading', {
        name: 'Adult obesity rate in United Kingdom, 1990–2022',
      }),
    ).toBeInTheDocument()
    expect(client.fetchRates).toHaveBeenCalledWith('GBR')
    expect(screen.getByTestId('trend-summary')).toHaveTextContent(
      'From 1990 to 2022, the rate in United Kingdom rose from 13.4% to 26.9%.',
    )
  })

  test('no country chosen: no chart and no Compare dropdown', async () => {
    renderAt()
    await screen.findByLabelText('Country')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText('Compare with (optional)'),
    ).not.toBeInTheDocument()
    expect(client.fetchRates).not.toHaveBeenCalled()
  })

  test('shows a loading state while the trend loads', async () => {
    renderAt('/explore?country=GBR')
    expect(await screen.findByText('Loading trend…')).toBeInTheDocument()
    expect(await screen.findByRole('img')).toBeInTheDocument()
  })

  test('a failed trend shows an error, and Try again recovers', async () => {
    vi.mocked(client.fetchRates).mockRejectedValueOnce(new Error('down'))
    renderAt('/explore?country=GBR')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't load the trend. Try again.",
    )
    // The fact still works without the chart.
    expect(screen.getByTestId('fact')).toHaveTextContent('United Kingdom')

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('img')).toBeInTheDocument()
    expect(client.fetchRates).toHaveBeenCalledTimes(2)
  })
})

describe('compare two countries', () => {
  async function compareSelect() {
    return screen.findByLabelText('Compare with (optional)')
  }

  test('a labelled Compare dropdown appears once a country is chosen', async () => {
    renderAt('/explore?country=GBR')
    const select = await compareSelect()
    expect(select).toHaveValue('')
    expect(within(select).getAllByRole('option')[0]).toHaveTextContent(
      'No comparison',
    )
  })

  test('the first country cannot also be chosen as the second', async () => {
    renderAt('/explore?country=GBR')
    const names = within(await compareSelect())
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(names).not.toContain('United Kingdom')
    // Every other country is offered.
    expect(names).toHaveLength(mocks.countries.length)
  })

  test('choosing a second country adds it to the chart, legend, summary and table, and the URL', async () => {
    renderAt('/explore?country=GBR')
    fireEvent.change(await compareSelect(), { target: { value: 'FRA' } })

    expect(screen.getByTestId('location')).toHaveTextContent(
      '/explore?country=GBR&compare=FRA',
    )
    expect(
      await screen.findByRole('heading', {
        name: 'Adult obesity rate in United Kingdom and France, 1990–2022',
      }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(
      ['United Kingdom(solid line)', 'France(dashed line)'],
    )
    expect(screen.getAllByTestId('trend-summary')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'Show data as table' }))
    expect(
      screen.getByRole('columnheader', { name: 'France (%)' }),
    ).toBeInTheDocument()
  })

  test('opening ?country=GBR&compare=FRA restores both', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    expect(await compareSelect()).toHaveValue('FRA')
    expect(screen.getByLabelText('Country')).toHaveValue('GBR')
    expect(
      await screen.findByRole('heading', {
        name: 'Adult obesity rate in United Kingdom and France, 1990–2022',
      }),
    ).toBeInTheDocument()
    expect(client.fetchRates).toHaveBeenCalledWith('GBR')
    expect(client.fetchRates).toHaveBeenCalledWith('FRA')
  })

  test('Clear comparison removes the second line and ?compare', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    fireEvent.click(
      await screen.findByRole('button', { name: 'Clear comparison' }),
    )
    expect(screen.getByTestId('location')).toHaveTextContent(
      /^\/explore\?country=GBR$/,
    )
    expect(await compareSelect()).toHaveValue('')
    expect(
      await screen.findByRole('heading', {
        name: 'Adult obesity rate in United Kingdom, 1990–2022',
      }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Clear comparison' }),
    ).not.toBeInTheDocument()
  })

  test('choosing "No comparison" also clears it', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    fireEvent.change(await compareSelect(), { target: { value: '' } })
    expect(screen.getByTestId('location')).toHaveTextContent(
      /^\/explore\?country=GBR$/,
    )
  })

  test('changing the first country keeps the comparison', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    fireEvent.change(await screen.findByLabelText('Country'), {
      target: { value: 'USA' },
    })
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/explore?country=USA&compare=FRA',
    )
    expect(
      await screen.findByRole('heading', {
        name: 'Adult obesity rate in United States and France, 1990–2022',
      }),
    ).toBeInTheDocument()
  })

  test('making the first country the same as the second drops the comparison', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    fireEvent.change(await screen.findByLabelText('Country'), {
      target: { value: 'FRA' },
    })
    expect(screen.getByTestId('location')).toHaveTextContent(
      /^\/explore\?country=FRA$/,
    )
  })

  test('clearing the first country removes both from the URL', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    fireEvent.change(await screen.findByLabelText('Country'), {
      target: { value: '' },
    })
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/explore$/)
    expect(
      screen.queryByLabelText('Compare with (optional)'),
    ).not.toBeInTheDocument()
  })

  test.each([
    ['the same country', '/explore?country=GBR&compare=GBR'],
    ['an unknown code', '/explore?country=GBR&compare=XXX'],
    ['no first country', '/explore?compare=FRA'],
  ])('?compare with %s is ignored', async (_label, url) => {
    renderAt(url)
    await screen.findByLabelText('Country')
    if (url.includes('country=GBR')) {
      expect(await compareSelect()).toHaveValue('')
      expect(
        await screen.findByRole('heading', {
          name: 'Adult obesity rate in United Kingdom, 1990–2022',
        }),
      ).toBeInTheDocument()
    }
    expect(client.fetchRates).not.toHaveBeenCalledWith('FRA')
    expect(client.fetchRates).not.toHaveBeenCalledWith('XXX')
  })

  test('the Compare dropdown and Clear button work with the keyboard', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    const select = await compareSelect()
    select.focus()
    expect(select).toHaveFocus()
    const clear = await screen.findByRole('button', {
      name: 'Clear comparison',
    })
    expect(clear.tagName).toBe('BUTTON')
    expect(clear).toHaveAttribute('type', 'button')
  })
})

describe('comparison fact', () => {
  test('choosing a second country shows its fact card too', async () => {
    renderAt('/explore?country=GBR')
    expect(screen.queryByTestId('compare-fact')).not.toBeInTheDocument()
    fireEvent.change(await screen.findByLabelText('Compare with (optional)'), {
      target: { value: 'FRA' },
    })
    expect(screen.getByTestId('fact')).toHaveTextContent(
      `In 2022, 26.9% of adults (18+) in United Kingdom had obesity. Source: ${SOURCE}.`,
    )
    expect(screen.getByTestId('compare-fact')).toHaveTextContent(
      `In 2022, 17.2% of adults (18+) in France had obesity. Source: ${SOURCE}.`,
    )
    const card = screen.getByRole('region', { name: 'Comparison' })
    expect(card).toHaveTextContent('of adults in France, 2022')
    expect(card).toHaveTextContent('In 1990: 8.9%')
  })

  test('each card has its own labelled copy button that copies its own sentence', async () => {
    const writeText = mockClipboard(() => Promise.resolve())
    renderAt('/explore?country=GBR&compare=FRA')
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Copy this fact about France',
      }),
    )
    const card = screen.getByRole('region', { name: 'Comparison' })
    expect(await within(card).findByText('Copied')).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith(
      `In 2022, 17.2% of adults (18+) in France had obesity. Source: ${SOURCE}.`,
    )
    // Only the comparison card says "Copied".
    expect(
      within(screen.getByRole('region', { name: 'Fact' })).queryByText(
        'Copied',
      ),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Copy this fact about United Kingdom',
      }),
    ).toBeInTheDocument()
  })

  test('both cards offer to save (sign in when signed out)', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    await screen.findByTestId('compare-fact')
    expect(
      screen.getAllByRole('link', { name: 'Sign in to save' }),
    ).toHaveLength(2)
  })

  test('Clear comparison removes the comparison card', async () => {
    renderAt('/explore?country=GBR&compare=FRA')
    fireEvent.click(
      await screen.findByRole('button', { name: 'Clear comparison' }),
    )
    expect(screen.queryByTestId('compare-fact')).not.toBeInTheDocument()
    expect(screen.getByTestId('fact')).toHaveTextContent('United Kingdom')
  })

  test('a comparison country with an impossible rate shows "No data" with nothing to copy', async () => {
    vi.mocked(client.fetchExploreData).mockResolvedValueOnce({
      countries: mocks.countries,
      rates: mocks.rates.map((r) =>
        r.countryCode === 'FRA' && r.year === 2022
          ? { ...r, ratePercent: Number.NaN }
          : r,
      ),
    })
    renderAt('/explore?country=GBR&compare=FRA')
    expect(await screen.findByTestId('compare-fact')).toHaveTextContent(
      'France, 2022: No data.',
    )
    expect(
      screen.queryByRole('button', { name: 'Copy this fact about France' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Copy this fact about United Kingdom',
      }),
    ).toBeInTheDocument()
  })
})
