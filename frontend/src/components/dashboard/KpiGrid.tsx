import type { ReactNode } from 'react'
import { StatTile } from '../ui'
import { CardError } from './CardError'

const skeleton = <span aria-hidden className="inline-block h-7 w-16 animate-pulse rounded bg-canvas" />

export type KpiTile = { label: string; value: ReactNode | undefined; pending: boolean }

/** The row of key figures. Pass `onRetry` only when something failed to load. */
export function KpiGrid({ tiles, onRetry }: { tiles: KpiTile[]; onRetry?: () => void }) {
  return (
    <section aria-label="Key figures" className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(t => (
          <StatTile key={t.label} label={t.label} value={t.pending ? skeleton : (t.value ?? '—')} />
        ))}
      </div>
      {onRetry && <CardError onRetry={onRetry} />}
    </section>
  )
}
