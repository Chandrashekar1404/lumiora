import { useState } from 'react'
import { useFinanceDashboard } from '../../api/dashboard'
import { PageHeader } from '../../components/PageHeader'
import { longDate } from '../../lib/format'
import { EnrollmentsCard } from './EnrollmentsCard'
import { KpiRow } from './KpiRow'
import { LeadPipelineCard } from './LeadPipelineCard'
import { RecentPaymentsCard } from './RecentPaymentsCard'
import { TodaysClassesCard } from './TodaysClassesCard'

function overdueText(n: number | undefined): string {
  if (!n) return ''
  return ` · ${n} fee ${n === 1 ? 'account' : 'accounts'} overdue`
}

/** Layout from the approved Figma frame "02 · Admin dashboard". */
export function AdminDashboardPage() {
  // Fixed for the life of the page so query keys and "today" stay stable.
  const [now] = useState(() => new Date())
  const overdue = useFinanceDashboard().data?.summary?.overdueFeeAccounts

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={`${longDate(now)}${overdueText(overdue)}`} />
      <KpiRow />
      <div className="grid gap-4 lg:grid-cols-2">
        <EnrollmentsCard today={now} />
        <LeadPipelineCard />
      </div>
      {/* Side by side only from the design's 1440px up: below that the payments table would be cut off. */}
      <div className="grid gap-4 min-[1440px]:grid-cols-[420fr_676fr]">
        <TodaysClassesCard now={now} />
        <RecentPaymentsCard today={now} />
      </div>
    </div>
  )
}
