import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type Trend = 'up' | 'down' | 'flat'

export type StatTileProps = {
  label: string
  value: ReactNode
  delta?: { value: string; trend: Trend }
  className?: string
}

const trendColour: Record<Trend, string> = {
  up: 'text-success',
  down: 'text-danger',
  flat: 'text-ink-muted',
}

export function StatTile({ label, value, delta, className }: StatTileProps) {
  return (
    <div className={cn('min-w-0 rounded-lg border border-line bg-surface p-5', className)}>
      <p className="truncate text-sm text-ink-muted">{label}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <p className="truncate text-2xl font-medium text-ink">{value}</p>
        {delta && <span className={cn('shrink-0 text-sm font-medium', trendColour[delta.trend])}>{delta.value}</span>}
      </div>
    </div>
  )
}
