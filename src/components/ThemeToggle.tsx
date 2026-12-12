import { useEffect, useState } from 'react'
import { applyTheme, getInitialTheme, saveTheme } from '../lib/theme.ts'
import Icon from './ui/Icon.tsx'

// The name says the mode the button switches TO, so it is never ambiguous.
// 'compact' shows only the icon (the name stays as aria-label and tooltip).
function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  function handleClick() {
    const next = theme === 'dark' ? 'light' : 'dark'
    saveTheme(next)
    setTheme(next)
  }

  const isDark = theme === 'dark'
  const label = isDark ? 'Light mode' : 'Dark mode'

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={compact ? label : undefined}
      title={compact ? label : undefined}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-md text-sm font-medium text-ink-2 transition-colors hover:bg-sunken hover:text-ink ${compact ? 'w-10' : 'px-3'}`}
    >
      <Icon name={isDark ? 'sun' : 'moon'} />
      {!compact && label}
    </button>
  )
}

export default ThemeToggle
