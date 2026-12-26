import { useId, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type CardProps = {
  title?: string
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, subtitle, actions, className, children }: CardProps) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className={cn('min-w-0 rounded-lg border border-line bg-surface p-5 sm:p-6', className)}
    >
      {(title || actions) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 id={titleId} className="truncate text-base font-medium text-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 truncate text-xs text-ink-muted">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2 pt-0.5">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
