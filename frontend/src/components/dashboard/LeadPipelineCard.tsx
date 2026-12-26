import { leadStatusLabel } from '../../api/leads'
import type { LeadStatus } from '../../api/types'
import { EmptyState } from '../ui'
import { BarList } from './BarList'
import { DashboardCard, type CardQuery } from './DashboardCard'

const STAGES: LeadStatus[] = ['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'CONVERTED']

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

  return (
    <DashboardCard title="Lead pipeline" subtitle={subtitle} link={{ to, label: 'Open' }} query={query}>
      {leads && total === 0 && <EmptyState title="No leads yet" />}
      {leads && total > 0 && (
        <>
          <BarList items={STAGES.map(key => ({ key, label: leadStatusLabel[key], count: leads[key] ?? 0, highlight: key === 'CONVERTED' }))} />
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
