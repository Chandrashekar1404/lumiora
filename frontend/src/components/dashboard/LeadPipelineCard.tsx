import type { LeadStatus } from '../../api/types'
import { cn } from '../../lib/cn'
import { EmptyState } from '../ui'
import { DashboardCard, type CardQuery } from './DashboardCard'

const STAGES: { status: LeadStatus; label: string }[] = [
  { status: 'NEW', label: 'New' },
  { status: 'CONTACTED', label: 'Contacted' },
  { status: 'INTERESTED', label: 'Interested' },
  // Not "Follow-up due": this counts the stage, whatever the follow-up date.
  { status: 'FOLLOW_UP', label: 'Follow-up' },
  { status: 'CONVERTED', label: 'Converted' },
]

type LeadPipelineCardProps = {
  leads?: Partial<Record<LeadStatus, number>>
  subtitle: string
  to: string
  /** Footnote with the share of all leads that converted. */
  showConverted?: boolean
  query: CardQuery
}

export function LeadPipelineCard({ leads, subtitle, to, showConverted = false, query }: LeadPipelineCardProps) {
  const total = leads ? Object.values(leads).reduce((sum, n) => sum + (n ?? 0), 0) : 0
  const counts = STAGES.map(s => ({ ...s, count: leads?.[s.status] ?? 0 }))
  const max = Math.max(1, ...counts.map(c => c.count))

  return (
    <DashboardCard title="Lead pipeline" subtitle={subtitle} link={{ to, label: 'Open' }} query={query}>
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
          {showConverted && (
            <p className="mt-5 text-xs text-ink-muted">
              {Math.round(((leads.CONVERTED ?? 0) / total) * 100)}% of leads converted
            </p>
          )}
        </>
      )}
    </DashboardCard>
  )
}
