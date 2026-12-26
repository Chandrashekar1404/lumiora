import { useMyDashboard } from '../../api/dashboard'
import type { LeadStatus } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { Card, EmptyState } from '../../components/ui'
import { cn } from '../../lib/cn'
import { CardError } from './CardError'
import { CardLink } from './CardLink'

const STAGES: { status: LeadStatus; label: string }[] = [
  { status: 'NEW', label: 'New' },
  { status: 'CONTACTED', label: 'Contacted' },
  { status: 'INTERESTED', label: 'Interested' },
  { status: 'FOLLOW_UP', label: 'Follow-up due' },
  { status: 'CONVERTED', label: 'Converted' },
]

export function LeadPipelineCard() {
  const me = useMyDashboard()
  const leads = me.data?.admin?.leadsByStatus

  const total = leads ? Object.values(leads).reduce((sum, n) => sum + (n ?? 0), 0) : 0
  const counts = STAGES.map(s => ({ ...s, count: leads?.[s.status] ?? 0 }))
  const max = Math.max(1, ...counts.map(c => c.count))
  const converted = leads?.CONVERTED ?? 0

  return (
    <Card title="Lead pipeline" subtitle="All leads" actions={<CardLink to={`${roleHome('ADMIN')}/leads`}>Open</CardLink>}>
      {me.isError && <CardError onRetry={() => void me.refetch()} />}
      {me.isPending && <div aria-hidden className="h-[212px] animate-pulse rounded-md bg-canvas" />}
      {leads && total === 0 && <EmptyState title="No leads yet" />}
      {leads && total > 0 && (
        <>
          <ul className="flex flex-col gap-5">
            {counts.map(({ status, label, count }) => (
              <li key={status} className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate text-ink">{label}</span>
                  <span className="tabular-nums text-ink">{count}</span>
                </div>
                <div aria-hidden className="h-2 overflow-hidden rounded-full bg-canvas">
                  <div
                    style={{ width: `${(count / max) * 100}%` }}
                    className={cn(
                      'h-full rounded-full transition-[width] duration-500 ease-out-soft motion-reduce:transition-none',
                      status === 'CONVERTED' ? 'bg-accent-bright' : 'bg-ink-muted',
                    )}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs text-ink-muted">{Math.round((converted / total) * 100)}% of leads converted</p>
        </>
      )}
    </Card>
  )
}
