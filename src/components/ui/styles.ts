// Shared class names, so every button, link and input looks and behaves the
// same. Focus rings come from the global :focus-visible rule in index.css.

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'inverse'
export type ButtonSize = 'sm' | 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:bg-accent-hover',
  secondary:
    'border border-line-strong bg-surface text-ink hover:border-ink hover:bg-sunken',
  quiet: 'text-ink-2 hover:bg-sunken hover:text-ink',
  inverse:
    'bg-surface text-navy hover:bg-sunken dark:bg-accent dark:text-accent-ink dark:hover:bg-accent-hover',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
}

export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
) {
  return `${base} ${variants[variant]} ${sizes[size]}`
}

// Inline links in body text: always underlined, never colour alone.
export const textLink =
  'font-medium text-accent underline decoration-1 underline-offset-4 hover:text-accent-hover hover:decoration-2'

export const inputClass =
  'block w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-3 hover:border-ink'

export const labelClass = 'block text-sm font-semibold text-ink'

export const hintClass = 'text-sm text-ink-2'

// Small uppercase label above a heading.
export const eyebrow =
  'text-meta font-semibold tracking-label text-accent uppercase'

export const pageContainer = 'mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8'
