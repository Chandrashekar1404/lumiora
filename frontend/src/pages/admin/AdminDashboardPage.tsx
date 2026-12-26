import { useState } from 'react'
import { useFinanceDashboard, useMyDashboard } from '../../api/dashboard'
import { roleHome } from '../../auth/roles'
import { EnrollmentsCard } from '../../components/dashboard/EnrollmentsCard'
import { LeadPipelineCard } from '../../components/dashboard/LeadPipelineCard'
import { RecentPaymentsCard } from '../../components/dashboard/RecentPaymentsCard'
import { TodaysClassesCard } from '../../components/dashboard/TodaysClassesCard'
import { PageHeader } from '../../components/PageHeader'
import { dashboardSubtitle, overdueAccountsText } from '../../lib/format'
import { KpiRow } from './KpiRow'

const home = roleHome('ADMIN')

/** Layout from the approved Figma frame "02 · Admin dashboard". */
export function AdminDashboardPage() {
  // Fixed for the life of the page so query keys and "today" stay stable.
  const [now] = useState(() => new Date())
  const me = useMyDashboard()
  const overdue = useFinanceDashboard().data?.summary?.overdueFeeAccounts

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now, overdueAccountsText(overdue))} />
      <KpiRow />
      <div className="grid gap-4 lg:grid-cols-2">
        <EnrollmentsCard today={now} />
        <LeadPipelineCard
          leads={me.data?.admin?.leadsByStatus}
          subtitle="All leads"
          to={`${home}/leads`}
          showConverted
          query={me}
        />
      </div>
      {/* Side by side only from the design's 1440px up: below that the payments table would be cut off. */}
      <div className="grid gap-4 min-[1440px]:grid-cols-[420fr_676fr]">
        <TodaysClassesCard now={now} to={`${home}/timetable`} />
        <RecentPaymentsCard today={now} to={`${home}/fees/payments`} />
      </div>
    </div>
  )
}
