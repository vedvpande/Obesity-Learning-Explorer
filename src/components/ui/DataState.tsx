import Icon from './Icon.tsx'
import { buttonClass } from './styles.ts'

// Shared loading and error states, so every data page behaves the same.

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-6 text-ink-2">
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-line border-t-accent motion-reduce:animate-none"
      />
      <span>{label}</span>
    </div>
  )
}

export function LoadError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-md border-l-4 border-danger bg-danger-soft px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-center gap-2 text-ink">
        <Icon name="alert" className="text-danger" />
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className={buttonClass('secondary', 'sm')}
      >
        Try again
      </button>
    </div>
  )
}
