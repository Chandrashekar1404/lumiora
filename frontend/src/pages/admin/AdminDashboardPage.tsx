import { useState } from 'react'
import { useFinanceDashboard } from '../../api/dashboard'
import { PageHeader } from '../../components/PageHeader'
import { longDate } from '../../lib/format'
import { KpiRow } from './KpiRow'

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
    </div>
  )
}
