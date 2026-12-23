import { Link } from 'react-router'

// The mark: a single 1990 -> 2022 slope, the comparison the site is built
// around. Same drawing as public/favicon.svg.
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 32 32"
      className={`size-8 shrink-0 ${className}`}
    >
      <rect
        width="32"
        height="32"
        rx="6"
        className="fill-navy dark:fill-sunken"
      />
      <path
        d="M7 23.5h18"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="text-navy-muted opacity-40"
      />
      <path
        d="M8 20l16-9"
        stroke="#fff"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <circle cx="8" cy="20" r="2.25" fill="#fff" />
      <circle cx="24" cy="11" r="2.75" className="fill-gold" />
    </svg>
  )
}

type Props = {
  // 'onNavy' for the dark login panel.
  tone?: 'default' | 'onNavy'
  className?: string
  markClassName?: string
}

// Wordmark link home. On phones the name may wrap and the strapline hides,
// so the header's buttons still fit on one row at 360px.
export function BrandLink({
  tone = 'default',
  className = '',
  markClassName = '',
}: Props) {
  const onNavy = tone === 'onNavy'
  return (
    <Link to="/" className={`inline-flex items-center gap-3 ${className}`}>
      <BrandMark className={markClassName} />
      <span className="flex flex-col leading-tight">
        <span
          className={`max-w-36 font-serif text-base font-semibold sm:max-w-none sm:text-lg ${onNavy ? 'text-navy-ink' : 'text-ink'}`}
        >
          Obesity Learning Explorer
        </span>
        <span
          className={`hidden text-meta sm:inline ${onNavy ? 'text-navy-muted' : 'text-ink-2'}`}
        >
          Adult obesity data for students
        </span>
      </span>
    </Link>
  )
}
