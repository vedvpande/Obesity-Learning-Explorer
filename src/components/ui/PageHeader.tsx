import type { ReactNode } from 'react'
import { usePageTitle } from '../../hooks/usePageTitle.ts'
import { eyebrow as eyebrowClass } from './styles.ts'

type Props = {
  title: string
  eyebrow?: string
  lead?: ReactNode
  // 'public' = serif editorial title; 'app' = compact sans title.
  variant?: 'public' | 'app'
  children?: ReactNode
}

// The top of every page: optional eyebrow, the page's only <h1>, a lead.
function PageHeader({
  title,
  eyebrow,
  lead,
  variant = 'public',
  children,
}: Props) {
  usePageTitle(title)
  const isPublic = variant === 'public'
  return (
    <header className={isPublic ? 'max-w-3xl' : ''}>
      {eyebrow && <p className={eyebrowClass}>{eyebrow}</p>}
      <h1
        className={
          isPublic
            ? 'mt-3 font-serif text-title font-semibold text-ink'
            : 'mt-1 text-app-title font-semibold tracking-tight text-ink'
        }
      >
        {title}
      </h1>
      {lead && (
        <p
          className={
            isPublic
              ? 'mt-4 text-lg leading-8 text-ink-2'
              : 'mt-2 text-base text-ink-2'
          }
        >
          {lead}
        </p>
      )}
      {children}
    </header>
  )
}

export default PageHeader
