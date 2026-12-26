import { useState } from 'react'
import { useMyDashboard } from '../../api/dashboard'
import type { LeadStats } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { LeadPipelineCard } from '../../components/dashboard/LeadPipelineCard'
import { PageHeader } from '../../components/PageHeader'
import { countLabel, dashboardSubtitle, formatPercent } from '../../lib/format'
import { ActiveTimeCard } from './ActiveTimeCard'
import { FollowUpsCard } from './FollowUpsCard'

const leadsPage = `${roleHome('COUNSELOR')}/leads`

/** With no closed leads the backend sends 0, which would read as "every lead was lost". */
function conversionRate({ byStatus, conversionRate }: LeadStats): string {
  const closed = (byStatus.CONVERTED ?? 0) + (byStatus.LOST ?? 0)
  return formatPercent(closed > 0 ? conversionRate : null)
}

export function CounselorDashboardPage() {
  const [now] = useState(() => new Date())
  const me = useMyDashboard()
  const stats = me.data?.counselor
  const pending = me.isPending
  const due = stats?.followUpsDue

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        subtitle={dashboardSubtitle(now, due ? `${countLabel(due, 'follow-up', 'follow-ups')} due` : undefined)}
      />
      <KpiGrid
        tiles={[
          { label: 'Leads', pending, value: stats?.totalLeads },
          { label: 'New leads', pending, value: stats && (stats.byStatus.NEW ?? 0) },
          { label: 'Follow-ups due', pending, value: due },
          { label: 'Conversion rate', pending, value: stats && conversionRate(stats) },
        ]}
        onRetry={me.isError ? () => void me.refetch() : undefined}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <FollowUpsCard today={now} to={`${leadsPage}?view=due`} />
        <LeadPipelineCard leads={stats?.byStatus} subtitle="Your leads" to={leadsPage} query={me} />
        <ActiveTimeCard today={now} />
      </div>
    </div>
  )
}
