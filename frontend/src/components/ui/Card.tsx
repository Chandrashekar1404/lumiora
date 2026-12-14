import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type CardProps = {
  title?: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}

export function Card({ title, actions, className, children }: CardProps) {
  return (
    <section className={cn('rounded-lg border border-line bg-surface p-5', className)}>
      {(title || actions) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="truncate text-base font-medium text-ink">{title}</h2>}
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  )
}
