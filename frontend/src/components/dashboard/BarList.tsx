import { cn } from '../../lib/cn'

export type BarItem = { key: string; label: string; count: number; /** Shown instead of the count. */ display?: string; highlight?: boolean }

/** Labelled horizontal bars, each measured against the longest. */
export function BarList({ items }: { items: BarItem[] }) {
  const max = Math.max(1, ...items.map(i => i.count))
  return (
    <ul className="flex flex-col gap-5">
      {items.map(({ key, label, count, display, highlight }) => (
        <li key={key} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-ink">{label}</span>
            <span className="tabular-nums text-ink">{display ?? count}</span>
          </div>
          <div aria-hidden className="h-2 overflow-hidden rounded-full bg-canvas">
            <div
              style={{ width: `${(count / max) * 100}%` }}
              className={cn(
                'h-full rounded-full transition-[width] duration-500 ease-out-soft motion-reduce:transition-none',
                highlight ? 'bg-accent-bright' : 'bg-ink-muted',
              )}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
