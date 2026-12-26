import { useState } from 'react'
import { useLeads, useLeadStats } from '../../api/leads'
import { useCounselorPerformance } from '../../api/performance'
import type { CounselorPerformance, LeadStats } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { LeadPipelineCard } from '../../components/dashboard/LeadPipelineCard'
import { TileLink } from '../../components/dashboard/TileLink'
import { PageHeader } from '../../components/PageHeader'
import { dashboardSubtitle, formatPercent } from '../../lib/format'
import { monthToDate } from '../../lib/periods'
import { CounselorsCard } from './CounselorsCard'

const home = roleHome('TEAM_LEADER')
const freeLeads = { search: '', status: '', source: '', courseId: '', counselorId: '', unassigned: 'true', page: 0 }

const openLeads = ({ totalLeads, byStatus }: LeadStats) => totalLeads - (byStatus.CONVERTED ?? 0) - (byStatus.LOST ?? 0)

/** Of everyone together. Nothing converted or lost yet: no rate. */
function conversionRate(counselors: CounselorPerformance[]): number | null {
  const converted = counselors.reduce((sum, c) => sum + c.converted, 0)
  const closed = converted + counselors.reduce((sum, c) => sum + c.lost, 0)
  return closed === 0 ? null : (converted / closed) * 100
}

export function TeamLeaderDashboardPage() {
  const [now] = useState(() => new Date())
  const free = useLeads(freeLeads)
  const stats = useLeadStats()
  const counselors = useCounselorPerformance(monthToDate(now))
  const failed = [free, stats].filter(q => q.isError)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now)} />
      <KpiGrid
        tiles={[
          {
            label: 'Leads not assigned',
            pending: free.isPending,
            value: free.data && <TileLink to={`${home}/leads?counselorId=none`}>{free.data.totalElements}</TileLink>,
          },
          { label: 'Open leads', pending: stats.isPending, value: stats.data && openLeads(stats.data) },
          {
            label: 'Follow-ups due',
            pending: stats.isPending,
            value: stats.data && <TileLink to={`${home}/leads?view=due`}>{stats.data.followUpsDue}</TileLink>,
          },
          { label: 'Conversion rate this month', pending: counselors.isPending, value: counselors.data && formatPercent(conversionRate(counselors.data)) },
        ]}
        onRetry={failed.length > 0 ? () => failed.forEach(q => void q.refetch()) : undefined}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <CounselorsCard query={counselors} to={`${home}/performance`} />
        <LeadPipelineCard leads={stats.data?.byStatus} subtitle="All leads" to={`${home}/leads`} showConverted query={stats} />
      </div>
    </div>
  )
}
