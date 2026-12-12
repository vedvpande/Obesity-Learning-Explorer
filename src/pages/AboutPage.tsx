import { Link } from 'react-router'
import Notice from '../components/ui/Notice.tsx'
import PageHeader from '../components/ui/PageHeader.tsx'
import { pageContainer, textLink } from '../components/ui/styles.ts'
import { OWID_SOURCE } from '../db/seedData.ts'

const h2Class = 'font-serif text-section font-semibold text-ink'
const textClass = 'mt-4 text-base leading-8 text-ink-2 sm:text-lg'

const method = [
  ['Source', OWID_SOURCE],
  [
    'What is measured',
    'The share of adults (aged 18 and over) with a body mass index (BMI) of 30 or more.',
  ],
  ['Years', '1990 to 2022, one value per country per year.'],
  [
    'How it is stored',
    'The data file is loaded into the site’s database as published. When you save a fact, the server copies the rate and source, so a citation never changes later.',
  ],
  [
    'Limits',
    'A rate describes a whole population. It can’t tell you anything about one person’s health.',
  ],
] as const

function AboutPage() {
  return (
    <div className={`${pageContainer} pt-12 pb-8 lg:pt-16`}>
      <PageHeader
        eyebrow="About"
        title="About Obesity Learning Explorer"
        lead="One simple place for students to look up, compare and cite adult obesity rates by country."
      />

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_20rem] lg:gap-16">
        <div className="max-w-prose">
          <section aria-labelledby="what-heading">
            <h2 id="what-heading" className={h2Class}>
              What this app is
            </h2>
            <p className={textClass}>
              Obesity Learning Explorer is one simple place for students to look
              up, compare and understand adult obesity trends around the world.
              You can pick a country, see its rate, and copy a fact with its
              year and source.
            </p>
          </section>

          <section
            aria-labelledby="project-heading"
            className="mt-12 border-t border-line pt-10"
          >
            <h2 id="project-heading" className={h2Class}>
              A learning project
            </h2>
            <p className={textClass}>
              This app was built as a learning project. It is for education
              only. It does not store any personal health information.
            </p>
          </section>

          <section
            aria-labelledby="report-heading"
            className="mt-12 border-t border-line pt-10"
          >
            <h2 id="report-heading" className={h2Class}>
              Data
            </h2>
            <p className={textClass}>
              Signed-in students can save facts (country, year, rate, source)
              with a short note, then copy all their citations at once. This
              saves only facts and notes, never personal health information.
            </p>
          </section>

          <section
            aria-labelledby="method-heading"
            className="mt-12 border-t border-line pt-10"
          >
            <h2 id="method-heading" className={h2Class}>
              Sources and method
            </h2>
            <dl className="mt-6">
              {method.map(([term, detail]) => (
                <div
                  key={term}
                  className="grid gap-1 border-t border-line py-4 first:border-0 sm:grid-cols-[10rem_1fr] sm:gap-6"
                >
                  <dt className="text-sm font-semibold text-ink">{term}</dt>
                  <dd className="leading-7 text-ink-2">{detail}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-ink-2">
              To quote a number correctly, see{' '}
              <Link to="/learn#cite-heading" className={textLink}>
                how to cite this data
              </Link>
              .
            </p>
          </section>
        </div>

        <aside aria-labelledby="disclaimer-heading" className="lg:pt-2">
          <Notice tone="info">
            <h2 id="disclaimer-heading" className="font-semibold">
              Disclaimer
            </h2>
            <p>
              For learning only. This site does not diagnose or give medical
              advice.
            </p>
          </Notice>
        </aside>
      </div>
    </div>
  )
}

export default AboutPage
