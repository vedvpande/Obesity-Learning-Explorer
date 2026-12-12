import type { ReactNode } from 'react'
import Icon, { type IconName } from './Icon.tsx'

export type NoticeTone = 'info' | 'warning' | 'success' | 'error' | 'neutral'

const tones: Record<NoticeTone, { box: string; icon: IconName }> = {
  info: { box: 'border-info bg-info-soft', icon: 'info' },
  warning: { box: 'border-warning bg-warning-soft', icon: 'alert' },
  success: { box: 'border-success bg-success-soft', icon: 'check' },
  error: { box: 'border-danger bg-danger-soft', icon: 'alert' },
  neutral: { box: 'border-line-strong bg-sunken', icon: 'info' },
}

const iconColour: Record<NoticeTone, string> = {
  info: 'text-info',
  warning: 'text-warning',
  success: 'text-success',
  error: 'text-danger',
  neutral: 'text-ink-2',
}

type Props = {
  tone?: NoticeTone
  title?: string
  children: ReactNode
  // 'alert' for errors that just appeared; omit for static notices.
  role?: 'alert' | 'status'
  className?: string
}

// A message box with a coloured left rule and an icon, so the meaning
// never depends on colour alone.
function Notice({
  tone = 'neutral',
  title,
  children,
  role,
  className = '',
}: Props) {
  return (
    <div
      role={role}
      className={`flex gap-3 rounded-md border-l-4 px-4 py-3 text-ink ${tones[tone].box} ${className}`}
    >
      <Icon name={tones[tone].icon} className={`mt-0.5 ${iconColour[tone]}`} />
      <div className="min-w-0 text-sm leading-6">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  )
}

export default Notice
