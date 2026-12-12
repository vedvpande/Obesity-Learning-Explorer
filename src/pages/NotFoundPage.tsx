import { Link } from 'react-router'
import PageHeader from '../components/ui/PageHeader.tsx'
import {
  buttonClass,
  pageContainer,
  textLink,
} from '../components/ui/styles.ts'

function NotFoundPage() {
  return (
    <div className={`${pageContainer} pt-16 pb-8 lg:pt-24`}>
      <PageHeader
        eyebrow="Error 404"
        title="Page not found"
        lead="We couldn't find that page. It may have moved, or the address may be mistyped."
      />
      <div className="mt-10 flex flex-wrap items-center gap-6">
        <Link to="/" className={buttonClass('primary')}>
          Go to the home page
        </Link>
        <Link to="/explore" className={textLink}>
          Look up a country instead
        </Link>
      </div>
    </div>
  )
}

export default NotFoundPage
