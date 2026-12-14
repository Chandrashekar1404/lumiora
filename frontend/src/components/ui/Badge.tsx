import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type BadgeStatus = 'neutral' | 'success' | 'warning' | 'danger' | 'accent'

export type BadgeProps = {
  status?: BadgeStatus
  className?: string
  children: ReactNode
}

const dots: Record<BadgeStatus, string> = {
  neutral: 'bg-ink-muted',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  accent: 'bg-accent',
}

/** Status label: never filled; colour lives only in the dot. */
export function Badge({ status = 'neutral', className, children }: BadgeProps) {
  return (
    <span
      data-badge
      className={cn(
        'inline-flex h-6 max-w-full items-center gap-1.5 rounded border border-line bg-surface px-2 text-xs text-ink',
        className,
      )}
    >
      <span data-dot aria-hidden className={cn('size-1.5 shrink-0 rounded-full', dots[status])} />
      <span className="truncate">{children}</span>
    </span>
  )
}
