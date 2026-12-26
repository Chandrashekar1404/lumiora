import { cn } from '../../lib/cn'

// Tallest bar; the rest of the 180px plot holds the value label above it.
const MAX_BAR_PX = 150

/** `short` replaces `display` above the bar when the full value would not fit. */
export type Bar = { label: string; value: number; display: string; short?: string; current: boolean }

/** One bar per month; only the current month gets the accent. */
export function BarChart({ label, bars }: { label: string; bars: Bar[] }) {
  const max = Math.max(1, ...bars.map(b => b.value))
  return (
    <div role="img" aria-label={`${label}: ${bars.map(b => `${b.label} ${b.display}`).join(', ')}`}>
      <div className="flex items-end gap-3 border-b border-line px-1 sm:gap-6">
        {bars.map(b => {
          // A zero month still shows a 2px stub so the baseline reads as data, not a gap.
          const height = Math.max(2, Math.round((b.value / max) * MAX_BAR_PX))
          return (
            <div key={b.label} title={`${b.label}: ${b.display}`} className="flex h-[180px] flex-1 flex-col items-center justify-end gap-2">
              <span className="text-xs tabular-nums text-ink-muted">{b.short ?? b.display}</span>
              <div
                data-month={b.label}
                style={{ height }}
                className={cn(
                  'w-full max-w-14 rounded-t transition-[height] duration-500 ease-out-soft motion-reduce:transition-none',
                  b.current ? 'bg-accent-bright' : 'bg-line',
                )}
              />
            </div>
          )
        })}
      </div>
      <div aria-hidden className="mt-2 flex gap-3 px-1 sm:gap-6">
        {bars.map(b => (
          <span key={b.label} className="flex-1 text-center text-xs text-ink-muted">{b.label}</span>
        ))}
      </div>
    </div>
  )
}
