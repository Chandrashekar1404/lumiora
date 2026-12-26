import type { ReactNode } from 'react'

/** Every page opens with its title (never a greeting) and an optional short subtitle. */
export function PageHeader({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <header className="min-w-0">
      <h1 className="truncate text-[28px] leading-9 text-ink">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
    </header>
  )
}
