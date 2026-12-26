import { useState } from 'react'
import { collectionTrend } from '../../api/accountant'
import { useFinanceDashboard } from '../../api/dashboard'
import { roleHome } from '../../auth/roles'
import { BarChart } from '../../components/dashboard/BarChart'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { RecentPaymentsCard } from '../../components/dashboard/RecentPaymentsCard'
import { PageHeader } from '../../components/PageHeader'
import { dashboardSubtitle, formatInr, formatInrShort, overdueAccountsText } from '../../lib/format'
import { OverdueFeesCard } from './OverdueFeesCard'

const feesPage = `${roleHome('ACCOUNTANT')}/fees`

export function AccountantDashboardPage() {
  const [now] = useState(() => new Date())
  const finance = useFinanceDashboard()
  const summary = finance.data?.summary
  const trend = finance.data && collectionTrend(finance.data.monthlyCollections, now)
  const thisMonth = trend?.find(m => m.current)?.amount
  const total = trend?.reduce((sum, m) => sum + m.amount, 0)
  const pending = finance.isPending

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now, overdueAccountsText(summary?.overdueFeeAccounts))} />
      <KpiGrid
        tiles={[
          { label: 'Collected this month', pending, value: thisMonth === undefined ? undefined : formatInr(thisMonth) },
          { label: 'Collected in total', pending, value: summary && formatInr(summary.totalPaid) },
          { label: 'Still to collect', pending, value: summary && formatInr(summary.totalBalance) },
          { label: 'Overdue fees', pending, value: summary && formatInr(summary.overdueAmount) },
        ]}
        onRetry={finance.isError ? () => void finance.refetch() : undefined}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <DashboardCard
          title="Collections"
          subtitle={total === undefined ? 'Last 6 months' : `Last 6 months · ${formatInr(total)}`}
          query={finance}
        >
          {trend && (
            <BarChart
              label="Collections per month"
              bars={trend.map(m => ({
                label: m.label,
                value: m.amount,
                display: formatInr(m.amount),
                short: formatInrShort(m.amount),
                current: m.current,
              }))}
            />
          )}
        </DashboardCard>
        <OverdueFeesCard to={`${feesPage}?status=OVERDUE`} />
      </div>
      <RecentPaymentsCard today={now} to={`${feesPage}/payments`} />
    </div>
  )
}
