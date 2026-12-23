import { Link } from 'react-router'
import PageHeader from '../components/ui/PageHeader.tsx'
import { pageContainer, textLink } from '../components/ui/styles.ts'
import { OWID_SOURCE } from '../db/seedData.ts'

const h2Class = 'font-serif text-section font-semibold text-ink'
const textClass = 'mt-4 text-base leading-8 text-ink-2 sm:text-lg'
const itemClass = 'border-t border-line py-4 first:border-0'

type Credit = {
  name: string
  author: string
  license: string
  licenseUrl: string
  use: string
}

const fonts: Credit[] = [
  {
    name: 'Inter',
    author: 'The Inter Project Authors',
    license: 'SIL Open Font License 1.1',
    licenseUrl: 'https://openfontlicense.org',
    use: 'Body text on the site and in the video.',
  },
  {
    name: 'Source Serif 4',
    author: 'Adobe',
    license: 'SIL Open Font License 1.1',
    licenseUrl: 'https://openfontlicense.org',
    use: 'Headings on the site and in the video.',
  },
]

function LicensesPage() {
  return (
    <div className={`${pageContainer} pt-12 pb-8 lg:pt-16`}>
      <PageHeader
        eyebrow="Credits"
        title="Licenses and credits"
        lead="The data, fonts and sounds this site uses, who made them, and the license for each."
      />

      <div className="mt-12 max-w-prose">
        <section aria-labelledby="data-heading">
          <h2 id="data-heading" className={h2Class}>
            Data
          </h2>
          <p className={textClass}>
            Every rate comes from {OWID_SOURCE}. Our World in Data publishes its
            data under the{' '}
            <a
              href="https://creativecommons.org/licenses/by/4.0/"
              className={textLink}
            >
              Creative Commons BY 4.0 license
            </a>
            . This site is not affiliated with the WHO or Our World in Data. For
            how the data is used, see{' '}
            <Link to="/about" className={textLink}>
              About and method
            </Link>
            .
          </p>
        </section>

        <section
          aria-labelledby="fonts-heading"
          className="mt-12 border-t border-line pt-10"
        >
          <h2 id="fonts-heading" className={h2Class}>
            Fonts
          </h2>
          <ul className="mt-6">
            {fonts.map((f) => (
              <li key={f.name} className={itemClass}>
                <p className="font-semibold text-ink">
                  {f.name}, by {f.author}
                </p>
                <p className="mt-1 leading-7 text-ink-2">
                  {f.use} License:{' '}
                  <a href={f.licenseUrl} className={textLink}>
                    {f.license}
                  </a>
                  .
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="video-credits-heading"
          className="mt-12 border-t border-line pt-10"
        >
          <h2 id="video-credits-heading" className={h2Class}>
            The video tour
          </h2>
          <ul className="mt-6">
            <li className={itemClass}>
              <p className="font-semibold text-ink">Screens</p>
              <p className="mt-1 leading-7 text-ink-2">
                Real screenshots of this site, captured from a local copy that
                used the same data file. No interface was mocked up.
              </p>
            </li>
            <li className={itemClass}>
              <p className="font-semibold text-ink">Music and sound effects</p>
              <p className="mt-1 leading-7 text-ink-2">
                Original music written for this project, played with the
                GeneralUser GS v2.0.3 SoundFont by S. Christian Collins
                (GeneralUser GS License v2.0, which allows use in music,
                including commercial use). The sound effects were made in code.
              </p>
              <p className="mt-2 leading-7 text-ink-2">
                The SoundFont’s author notes that some of its samples came from
                other free SoundFonts, so he cannot be fully sure where every
                sample started. More at{' '}
                <a
                  href="https://www.schristiancollins.com"
                  className={textLink}
                >
                  schristiancollins.com
                </a>
                .
              </p>
            </li>
            <li className={itemClass}>
              <p className="font-semibold text-ink">Voice</p>
              <p className="mt-1 leading-7 text-ink-2">
                There is no narration, and no AI voice was used. Captions
                describe the music and sound effects.
              </p>
            </li>
          </ul>
        </section>
      </div>
    </div>
  )
}

export default LicensesPage
