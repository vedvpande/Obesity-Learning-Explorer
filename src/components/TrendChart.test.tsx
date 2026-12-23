import { fireEvent, render, screen, within } from '@testing-library/react'
import { seriesFor, SOURCE } from '../mocks/countries.ts'
import { toTrendSeries } from '../lib/trend.ts'
import TrendChart from './TrendChart.tsx'

const gbr = toTrendSeries(seriesFor('GBR'))
const fra = toTrendSeries(seriesFor('FRA'))

function openTable() {
  fireEvent.click(screen.getByRole('button', { name: 'Show data as table' }))
  return screen.getByRole('table')
}

describe('one country', () => {
  test('the title names the country and the years', () => {
    render(<TrendChart series={[gbr]} />)
    expect(
      screen.getByRole('heading', {
        name: 'Adult obesity rate in United Kingdom, 1990–2022',
      }),
    ).toBeInTheDocument()
  })

  test('the chart has an accessible name with the summary', () => {
    render(<TrendChart series={[gbr]} />)
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Line chart. From 1990 to 2022, the rate in United Kingdom rose from 13.4% to 26.9%.',
    )
  })

  test('shows the summary sentence, the source and the y-axis label', () => {
    render(<TrendChart series={[gbr]} />)
    expect(screen.getByTestId('trend-summary')).toHaveTextContent(
      'From 1990 to 2022, the rate in United Kingdom rose from 13.4% to 26.9%.',
    )
    expect(screen.getByText(`Source: ${SOURCE}`)).toBeInTheDocument()
    expect(
      screen.getByText('Adults (18+) with obesity (%)'),
    ).toBeInTheDocument()
  })

  test('says "fell" for a falling rate', () => {
    const falling = {
      ...gbr,
      name: 'Testland',
      values: new Map([
        [1990, 20],
        [2022, 12],
      ]),
    }
    render(<TrendChart series={[falling]} />)
    expect(screen.getByTestId('trend-summary')).toHaveTextContent(
      'From 1990 to 2022, the rate in Testland fell from 20.0% to 12.0%.',
    )
  })

  test('the y-axis starts at 0 and the x-axis runs from 1990 to 2022', () => {
    const { container } = render(<TrendChart series={[gbr]} />)
    const text = container.textContent ?? ''
    expect(text).toContain('0%')
    expect(text).toContain('30%')
    for (const year of ['1990', '2000', '2010', '2022']) {
      expect(text).toContain(year)
    }
  })

  test('the table is hidden until asked for, then has all 33 years', () => {
    render(<TrendChart series={[gbr]} />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: 'Show data as table' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    const table = openTable()
    expect(
      screen.getByRole('button', { name: 'Hide data table' }),
    ).toHaveAttribute('aria-expanded', 'true')
    // 1 header row + 33 years
    expect(within(table).getAllByRole('row')).toHaveLength(34)
    expect(
      within(table).getByRole('columnheader', { name: 'United Kingdom (%)' }),
    ).toBeInTheDocument()
  })

  test('the table can be reached with the keyboard', () => {
    render(<TrendChart series={[gbr]} />)
    openTable()
    expect(
      screen.getByRole('region', {
        name: 'Data table: Adult obesity rate in United Kingdom, 1990–2022',
      }),
    ).toHaveAttribute('tabindex', '0')
  })

  test('hiding the table removes it again', () => {
    render(<TrendChart series={[gbr]} />)
    openTable()
    fireEvent.click(screen.getByRole('button', { name: 'Hide data table' }))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  // Five country/year pairs: the table shows exactly the data values.
  test.each([
    ['GBR', 1990, '13.4'],
    ['GBR', 2006, '20.2'], // 20.15 rounded half up, as in citations
    ['FRA', 2022, '17.2'],
    ['USA', 2006, '30.6'], // 30.55
    ['JPN', 1990, '2.1'],
  ])('%s %i shows %s', (code, year, expected) => {
    render(<TrendChart series={[toTrendSeries(seriesFor(code))]} />)
    const row = within(openTable()).getByRole('row', {
      name: new RegExp(`^${year} `),
    })
    expect(within(row).getByRole('cell')).toHaveTextContent(expected)
  })

  test('a year with an impossible value shows "No data" in the table', () => {
    const data = seriesFor('GBR')
    data.rates[5]!.ratePercent = Number.NaN
    render(<TrendChart series={[toTrendSeries(data)]} />)
    const row = within(openTable()).getByRole('row', { name: /^1995 / })
    expect(within(row).getByRole('cell')).toHaveTextContent('No data')
  })
})

describe('two countries', () => {
  test('the title and legend name both countries, solid and dashed', () => {
    render(<TrendChart series={[gbr, fra]} />)
    expect(
      screen.getByRole('heading', {
        name: 'Adult obesity rate in United Kingdom and France, 1990–2022',
      }),
    ).toBeInTheDocument()
    const legend = screen.getByRole('list')
    const items = within(legend).getAllByRole('listitem')
    expect(items.map((i) => i.textContent)).toEqual([
      'United Kingdom(solid line)',
      'France(dashed line)',
    ])
  })

  test('the summary covers both countries', () => {
    render(<TrendChart series={[gbr, fra]} />)
    expect(
      screen.getAllByTestId('trend-summary').map((p) => p.textContent),
    ).toEqual([
      'From 1990 to 2022, the rate in United Kingdom rose from 13.4% to 26.9%.',
      'From 1990 to 2022, the rate in France rose from 8.9% to 17.2%.',
    ])
    expect(screen.getByRole('img')).toHaveAccessibleName(
      expect.stringContaining('France rose from 8.9% to 17.2%'),
    )
  })

  test('the table has a column for each country', () => {
    render(<TrendChart series={[gbr, fra]} />)
    const table = openTable()
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Year', 'United Kingdom (%)', 'France (%)'])
    const row = within(table).getByRole('row', { name: /^2022 / })
    expect(
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['26.9', '17.2'])
  })

  test('the source is shown once when both share it', () => {
    render(<TrendChart series={[gbr, fra]} />)
    expect(screen.getAllByText(`Source: ${SOURCE}`)).toHaveLength(1)
  })
})
