import { useState } from 'react'
import { Link } from 'react-router'
import DistributionChart from '../components/DistributionChart.tsx'
import PromoVideo from '../components/PromoVideo.tsx'
import { Loading, LoadError } from '../components/ui/DataState.tsx'
import Icon from '../components/ui/Icon.tsx'
import {
  buttonClass,
  eyebrow,
  pageContainer,
  textLink,
} from '../components/ui/styles.ts'
import { OWID_SOURCE } from '../db/seedData.ts'
import { useExploreData } from '../hooks/useExploreData.ts'
import { usePageTitle } from '../hooks/usePageTitle.ts'
import {
  buildFactSentence,
  EXAMPLE_COUNTRY,
  EXAMPLE_ROW,
} from '../lib/facts.ts'
import { biggestRises, buildOverview } from '../lib/overview.ts'
import { formatChange, formatRate } from '../lib/rankings.ts'

const sectionTitle = 'mt-3 font-serif text-section font-semibold text-ink'

const steps = [
  {
    title: 'Look up a country',
    text: 'Choose any country to see the share of its adults with obesity, with the year and the source beside the number.',
    to: '/explore',
    action: 'Look up a country',
  },
  {
    title: 'Compare across the world',
    text: 'Rank every country by its 1990 rate, its 2022 rate, or how much it changed in between.',
    to: '/rankings',
    action: 'Open the rankings',
  },
  {
    title: 'Cite it correctly',
    text: 'Copy a fact as a ready-made sentence, or sign in to collect facts in My Report and copy every citation at once.',
    to: '/learn#cite-heading',
    action: 'How to cite',
  },
]

const guides = [
  {
    id: 'meaning-heading',
    title: 'What does “obesity rate” mean?',
    text: 'How the rate is measured, what BMI 30 means, and why it describes a population rather than a person.',
  },
  {
    id: 'causes-heading',
    title: 'Common causes',
    text: 'Environment, income, food, genetics, health and sleep: why rates change, and why blame does not help.',
  },
  {
    id: 'cite-heading',
    title: 'How to cite this data',
    text: 'The four things every citation needs, with a worked example from the dataset.',
  },
]

function LandingPage() {
  usePageTitle()
  return (
    <>
      <Hero />
      <Introduction />
      <SeeItInAction />
      <DataPreview />
      <LearningSection />
      <MethodSection />
      <ClosingCta />
    </>
  )
}

function Hero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className={`${pageContainer} grid gap-12 pt-16 pb-20 lg:grid-cols-[7fr_5fr] lg:items-end lg:gap-16 lg:pt-24 lg:pb-24`}
    >
      <div>
        <p className={eyebrow}>Adult obesity data, 1990–2022</p>
        <h1
          id="hero-heading"
          className="mt-4 max-w-3xl font-serif text-display font-semibold text-ink"
        >
          Understanding obesity through data and science.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-ink-2">
          Explore global obesity trends, compare countries, and develop a deeper
          understanding of population health through interactive data and
          educational resources.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/explore" className={buttonClass('primary', 'lg')}>
            Explore the Data
            <Icon name="arrowRight" />
          </Link>
          <Link to="/learn" className={buttonClass('secondary', 'lg')}>
            Start Learning
          </Link>
        </div>
      </div>

      {/* What the site produces: a citation-ready sentence. */}
      <figure className="border-l-2 border-gold pl-6">
        <figcaption className="text-meta font-semibold tracking-label text-ink-2 uppercase">
          A fact, ready to cite
        </figcaption>
        <blockquote className="mt-4 font-serif text-xl leading-8 text-ink">
          {buildFactSentence(EXAMPLE_COUNTRY, EXAMPLE_ROW)}
        </blockquote>
        <p className="mt-4 text-sm text-ink-2">
          Every number on this site comes with its year and its source.
        </p>
      </figure>
    </section>
  )
}

function Introduction() {
  return (
    <section
      aria-labelledby="intro-heading"
      className="border-y border-line bg-surface"
    >
      <div className={`${pageContainer} py-20`}>
        <div className="max-w-2xl">
          <p className={eyebrow}>What this site is for</p>
          <h2 id="intro-heading" className={sectionTitle}>
            Trustworthy numbers for school work, in one place.
          </h2>
          <p className="mt-4 text-lg leading-8 text-ink-2">
            Official health statistics are often buried in long reports. This
            site keeps one public dataset of adult obesity rates, explains what
            it measures, and helps you quote it accurately.
          </p>
        </div>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
          {steps.map((step, i) => (
            <li key={step.title} className="border-t border-line pt-6">
              <p className="font-serif text-lg font-semibold text-accent tabular-nums">
                {String(i + 1).padStart(2, '0')}
              </p>
              <h3 className="mt-2 text-lg font-semibold text-ink">
                {step.title}
              </h3>
              <p className="mt-2 leading-7 text-ink-2">{step.text}</p>
              <Link
                to={step.to}
                className={`${textLink} mt-4 inline-flex items-center gap-1`}
              >
                {step.action}
                <Icon name="arrowRight" size={16} />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// A 30-second tour of the site. Nothing loads until the visitor presses play.
function SeeItInAction() {
  return (
    <section
      aria-labelledby="video-heading"
      className={`${pageContainer} py-20`}
    >
      <div className="max-w-2xl">
        <p className={eyebrow}>Video tour</p>
        <h2 id="video-heading" className={sectionTitle}>
          See it in action.
        </h2>
        <p className="mt-4 text-lg leading-8 text-ink-2">
          In 30 seconds: look up a country, copy a ready-made citation, compare
          two countries and rank them all. Watch it widescreen or vertical.
          Captions are built into the picture, and there is no narration.
        </p>
      </div>
      <div className="mt-10">
        <PromoVideo />
      </div>
    </section>
  )
}

function DataPreview() {
  const explore = useExploreData()
  const [highlight, setHighlight] = useState(EXAMPLE_COUNTRY.code)
  const overview =
    explore.status === 'ready'
      ? buildOverview(explore.data.countries, explore.data.rates)
      : null
  const rises = overview ? biggestRises(overview.points, 5) : []
  const source =
    explore.status === 'ready' ? explore.data.rates[0]?.source : undefined
  // Fall back to the first country if the example isn't in the data.
  const chosen =
    overview?.points.some((p) => p.code === highlight) || !overview
      ? highlight
      : (overview.points[0]?.code ?? '')

  return (
    <section
      aria-labelledby="data-heading"
      className={`${pageContainer} py-20`}
    >
      <div className="max-w-2xl">
        <p className={eyebrow}>The data</p>
        <h2 id="data-heading" className={sectionTitle}>
          How adult obesity rates shifted between 1990 and 2022.
        </h2>
        {overview && (
          <p className="mt-4 text-lg leading-8 text-ink-2">
            Across {overview.points.length} countries, the median rate went from{' '}
            {formatRate(overview.median1990)}% to{' '}
            {formatRate(overview.median2022)}%. It rose in {overview.rose}{' '}
            {overview.rose === 1 ? 'country' : 'countries'} and fell in{' '}
            {overview.fell}.
          </p>
        )}
      </div>

      <div className="mt-10">
        {explore.status === 'loading' && <Loading label="Loading data…" />}
        {explore.status === 'error' && (
          <LoadError
            message="Couldn't load the data. Try again."
            onRetry={explore.retry}
          />
        )}
        {overview && (
          <div className="grid gap-12 lg:grid-cols-[2fr_1fr] lg:gap-16">
            <figure className="min-w-0">
              <DistributionChart
                overview={overview}
                highlight={chosen}
                onHighlightChange={setHighlight}
              />
              <figcaption className="mt-6 border-t border-line pt-4 text-sm text-ink-2">
                Source: {source ?? OWID_SOURCE}.{' '}
                <Link to="/rankings" className={textLink}>
                  See every value in a table
                </Link>
              </figcaption>
            </figure>

            <section aria-labelledby="rises-heading">
              <h3 id="rises-heading" className="text-lg font-semibold text-ink">
                Largest increases since 1990
              </h3>
              <p className="mt-1 text-sm text-ink-2">
                Change in percentage points.
              </p>
              <table className="mt-4 w-full text-sm">
                <caption className="sr-only">
                  The five countries whose adult obesity rate rose the most
                  between 1990 and 2022, in percentage points.
                </caption>
                <thead>
                  <tr className="border-b border-line text-left text-ink-2">
                    <th scope="col" className="py-2 font-medium">
                      Country
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      2022
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Change
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rises.map((row) => (
                    <tr key={row.code} className="border-b border-line">
                      <th scope="row" className="py-3 text-left font-normal">
                        <Link
                          to={`/explore?country=${row.code}`}
                          className="text-ink hover:text-accent hover:underline"
                        >
                          {row.name}
                        </Link>
                      </th>
                      <td className="py-3 text-right text-ink-2 tabular-nums">
                        {formatRate(row.rate2022)}%
                      </td>
                      <td className="py-3 text-right font-semibold text-ink tabular-nums">
                        {formatChange(row.change)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Link
                to="/rankings"
                className={`${textLink} mt-6 inline-flex items-center gap-1`}
              >
                Compare every country
                <Icon name="arrowRight" size={16} />
              </Link>
            </section>
          </div>
        )}
      </div>
    </section>
  )
}

function LearningSection() {
  return (
    <section
      aria-labelledby="learn-heading"
      className="border-y border-line bg-surface"
    >
      <div
        className={`${pageContainer} grid gap-12 py-20 lg:grid-cols-[1fr_2fr] lg:gap-16`}
      >
        <div>
          <p className={eyebrow}>Learn</p>
          <h2 id="learn-heading" className={sectionTitle}>
            Read the numbers with care.
          </h2>
          <p className="mt-4 leading-7 text-ink-2">
            Short, plain-language guides to what the data measures and how to
            use it fairly in your work.
          </p>
          <Link to="/learn" className={`${buttonClass('secondary')} mt-8`}>
            Start Learning
          </Link>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {guides.map((g) => (
            <li key={g.id}>
              <Link
                to={`/learn#${g.id}`}
                className="group flex items-start justify-between gap-6 py-6"
              >
                <span>
                  <span className="block font-serif text-xl font-semibold text-ink group-hover:text-accent">
                    {g.title}
                  </span>
                  <span className="mt-2 block leading-7 text-ink-2">
                    {g.text}
                  </span>
                </span>
                <Icon
                  name="arrowRight"
                  className="mt-1 text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-accent"
                />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function MethodSection() {
  const facts = [
    ['Source', OWID_SOURCE],
    [
      'Measure',
      'Share of adults aged 18 and over with a body mass index (BMI) of 30 or more.',
    ],
    ['Years', '1990 to 2022, one value per country per year.'],
    [
      'Limits',
      'Rates describe whole populations. They say nothing about any one person’s health.',
    ],
  ] as const
  return (
    <section
      aria-labelledby="method-heading"
      className={`${pageContainer} grid gap-12 py-20 lg:grid-cols-[1fr_2fr] lg:gap-16`}
    >
      <div>
        <p className={eyebrow}>Sources and method</p>
        <h2 id="method-heading" className={sectionTitle}>
          Where the numbers come from.
        </h2>
        <p className="mt-4 leading-7 text-ink-2">
          One public dataset, stored with the site and never changed by hand.
          Saved facts keep the source they were saved with.
        </p>
        <Link
          to="/about"
          className={`${textLink} mt-6 inline-flex items-center gap-1`}
        >
          About this project
          <Icon name="arrowRight" size={16} />
        </Link>
      </div>
      <dl className="grid gap-x-8 sm:grid-cols-[10rem_1fr]">
        {facts.map(([term, detail]) => (
          <div key={term} className="contents">
            <dt className="border-t border-line pt-4 text-sm font-semibold text-ink sm:pb-6">
              {term}
            </dt>
            <dd className="pt-1 pb-6 leading-7 text-ink-2 sm:border-t sm:border-line sm:pt-4">
              {detail}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function ClosingCta() {
  return (
    <section aria-labelledby="cta-heading" className={`${pageContainer}`}>
      <div className="flex flex-col gap-8 rounded-lg bg-navy px-6 py-12 sm:px-12 md:flex-row md:items-center md:justify-between dark:border dark:border-line">
        <div className="max-w-xl">
          <h2
            id="cta-heading"
            className="font-serif text-section font-semibold text-navy-ink"
          >
            Start with your own country.
          </h2>
          <p className="mt-3 leading-7 text-navy-muted">
            Find its rate, see the year and source, and copy a sentence you can
            put straight into your report.
          </p>
        </div>
        <Link
          to="/explore"
          className={`${buttonClass('inverse', 'lg')} self-start md:self-auto`}
        >
          Explore the Data
          <Icon name="arrowRight" />
        </Link>
      </div>
    </section>
  )
}

export default LandingPage
