import { useEnrollmentTrend } from '../../api/dashboard'
import { Card } from '../../components/ui'
import { cn } from '../../lib/cn'
import { CardError } from './CardError'

// Tallest bar; the rest of the 180px plot holds the value label above it.
const MAX_BAR_PX = 150

export function EnrollmentsCard({ today }: { today: Date }) {
  const trend = useEnrollmentTrend(today)
  const months = trend.data
  const total = months?.reduce((sum, m) => sum + m.count, 0)

  return (
    <Card title="Enrollments" subtitle={total === undefined ? 'Last 6 months' : `Last 6 months · ${total} new students`}>
      {trend.isError && <CardError onRetry={() => void trend.refetch()} />}
      {trend.isPending && <div aria-hidden className="h-[212px] animate-pulse rounded-md bg-canvas" />}
      {months && (
        <div role="img" aria-label={`Enrollments per month: ${months.map(m => `${m.label} ${m.count}`).join(', ')}`}>
          <div className="flex items-end gap-3 border-b border-line px-1 sm:gap-6">
            {months.map(m => {
              const max = Math.max(1, ...months.map(x => x.count))
              // A zero month still shows a 2px stub so the baseline reads as data, not a gap.
              const height = Math.max(2, Math.round((m.count / max) * MAX_BAR_PX))
              return (
                <div key={m.label} title={`${m.label}: ${m.count}`} className="flex h-[180px] flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-xs tabular-nums text-ink-muted">{m.count}</span>
                  <div
                    data-month={m.label}
                    style={{ height }}
                    className={cn(
                      'w-full max-w-14 rounded-t transition-[height] duration-500 ease-out-soft motion-reduce:transition-none',
                      m.current ? 'bg-accent-bright' : 'bg-line',
                    )}
                  />
                </div>
              )
            })}
          </div>
          <div aria-hidden className="mt-2 flex gap-3 px-1 sm:gap-6">
            {months.map(m => (
              <span key={m.label} className="flex-1 text-center text-xs text-ink-muted">{m.label}</span>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
