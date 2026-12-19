import { Link } from 'react-router'
import Icon from '../components/ui/Icon.tsx'
import PageHeader from '../components/ui/PageHeader.tsx'
import { pageContainer, textLink } from '../components/ui/styles.ts'
import {
  buildFactSentence,
  EXAMPLE_COUNTRY,
  EXAMPLE_ROW,
} from '../lib/facts.ts'
import { useActiveSection } from '../lib/useActiveSection.ts'

const linkClass = textLink
const textClass = 'mt-4 text-base leading-8 text-ink-2 sm:text-lg'
const sectionClass =
  'scroll-mt-24 border-t border-line pt-10 mt-12 first:mt-0 first:border-0 first:pt-0'
const h2Class = 'font-serif text-section font-semibold text-ink'

const contents = [
  { id: 'meaning-heading', label: 'What “obesity rate” means' },
  { id: 'causes-heading', label: 'Common causes' },
  { id: 'cite-heading', label: 'How to cite this data' },
  { id: 'support-heading', label: 'Need support?' },
]

// NEDA, the US National Eating Disorders Association (a nonprofit).
export const SUPPORT_URL = 'https://www.nationaleatingdisorders.org/'

// Same builder and source as "Copy this fact" on Explore, using the real
// United States 2022 value from data/obesity_countries.csv.
function exampleCitation() {
  return buildFactSentence(EXAMPLE_COUNTRY, EXAMPLE_ROW)
}

const contentIds = contents.map((c) => c.id)

function LearnPage() {
  const activeId = useActiveSection(contentIds)
  return (
    <div className={`${pageContainer} pt-12 pb-8 lg:pt-16`}>
      <PageHeader
        eyebrow="Guides"
        title="Learn"
        lead="Short, plain-language guides to help you understand and use the numbers on this site."
      />

      <div className="mt-12 grid gap-10 lg:grid-cols-[14rem_1fr] lg:gap-16">
        <nav
          aria-label="On this page"
          className="lg:sticky lg:top-24 lg:self-start"
        >
          <p className="text-meta font-semibold tracking-label text-ink-2 uppercase">
            On this page
          </p>
          <ol className="mt-3 border-l border-line">
            {contents.map((c) => {
              const current = c.id === activeId
              return (
                <li key={c.id}>
                  <a
                    href={`#${c.id}`}
                    aria-current={current ? 'location' : undefined}
                    className={`-ml-px block border-l-2 py-2 pl-4 text-sm hover:border-accent hover:text-ink ${
                      current
                        ? 'border-accent font-semibold text-ink'
                        : 'border-transparent text-ink-2'
                    }`}
                  >
                    {c.label}
                  </a>
                </li>
              )
            })}
          </ol>
        </nav>

        <article className="max-w-prose">
          <section aria-labelledby="meaning-heading" className={sectionClass}>
            <h2 id="meaning-heading" className={`${h2Class} scroll-mt-24`}>
              What does "obesity rate" mean?
            </h2>
            <p className={textClass}>
              The obesity rate is the share of adults (aged 18 and over) in a
              country who have obesity. For example, a rate of 25% means about 1
              in every 4 adults.
            </p>
            <p className={textClass}>
              For adults, obesity is usually defined as a body mass index (BMI)
              of 30 or more. BMI is worked out from height and weight. It is a
              rough measure that is useful for comparing large groups of people,
              such as whole countries or the same country over time.
            </p>
            <p className={textClass}>
              The rate describes a whole population. It is not a test for any
              one person, and it can't tell you anything about an individual's
              health.
            </p>
          </section>

          <section aria-labelledby="causes-heading" className={sectionClass}>
            <h2 id="causes-heading" className={`${h2Class} scroll-mt-24`}>
              Common causes
            </h2>
            <p className={textClass}>
              Obesity rates change because of many things working together, most
              of them outside any one person's control. Researchers point to:
            </p>
            <ul className="mt-4 space-y-3 text-base leading-7 text-ink-2 sm:text-lg sm:leading-8">
              <li>
                <strong className="font-semibold text-ink">Environment:</strong>{' '}
                how towns are built, how easy it is to walk or play safely, and
                how much food advertising people see.
              </li>
              <li>
                <strong className="font-semibold text-ink">Income:</strong>{' '}
                fresh food can cost more, and people on lower incomes often have
                less time and money to choose from.
              </li>
              <li>
                <strong className="font-semibold text-ink">
                  Food availability:
                </strong>{' '}
                which foods are cheap, easy to find and heavily processed in a
                country.
              </li>
              <li>
                <strong className="font-semibold text-ink">Genetics:</strong>{' '}
                genes affect appetite and how the body stores energy, so some
                people are more likely to develop obesity.
              </li>
              <li>
                <strong className="font-semibold text-ink">
                  Health conditions and medicines:
                </strong>{' '}
                some illnesses and treatments can lead to weight gain.
              </li>
              <li>
                <strong className="font-semibold text-ink">
                  Sleep and stress:
                </strong>{' '}
                long working hours, poor sleep and stress can all play a part.
              </li>
            </ul>
            <p className={textClass}>
              Because of this, it's fairer and more accurate to talk about
              "people with obesity" rather than blaming individuals.
            </p>
          </section>

          <section aria-labelledby="cite-heading" className={sectionClass}>
            <h2 id="cite-heading" className={`${h2Class} scroll-mt-24`}>
              How to cite this data
            </h2>
            <p className={textClass}>
              A good citation says the country, the year, the rate and the
              source. The{' '}
              <Link to="/explore" className={linkClass}>
                Explore page
              </Link>{' '}
              builds this sentence for you with its "Copy this fact" button. For
              example:
            </p>
            <blockquote
              data-testid="citation-example"
              className="mt-6 border-l-2 border-gold bg-surface py-4 pr-4 pl-6 font-serif text-lg leading-8 text-ink"
            >
              {exampleCitation()}
            </blockquote>
            <p className={textClass}>
              Always copy the year with the number, because rates change over
              time.
            </p>
          </section>

          <section
            aria-labelledby="support-heading"
            className="mt-12 rounded-lg border border-line bg-surface p-6 sm:p-8"
          >
            <h2
              id="support-heading"
              className="scroll-mt-24 text-xl font-semibold text-ink"
            >
              Need support?
            </h2>
            <p className="mt-3 leading-7 text-ink-2">
              If reading about weight or food is hard for you, you're not alone,
              and help is available.
            </p>
            <p className="mt-3">
              <a
                href={SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${linkClass} inline-flex items-center gap-1`}
              >
                Get support from NEDA, the US eating disorder charity (opens in
                a new tab)
                <Icon name="external" size={16} />
              </a>
            </p>
            <p className="mt-3 leading-7 text-ink-2">
              Outside the US, talk to a trusted adult, a school counsellor or a
              doctor.
            </p>
          </section>
        </article>
      </div>
    </div>
  )
}

export default LearnPage
