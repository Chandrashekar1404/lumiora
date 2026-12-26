import { useState } from 'react'
import { useFinanceDashboard, useMyDashboard } from '../../api/dashboard'
import { roleHome } from '../../auth/roles'
import { EnrollmentsCard } from '../../components/dashboard/EnrollmentsCard'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { PageHeader } from '../../components/PageHeader'
import { dashboardSubtitle, formatInr } from '../../lib/format'
import { OrganizationsCard } from './OrganizationsCard'
import { RecentActivityCard } from './RecentActivityCard'

const home = roleHome('SUPER_ADMIN')

/** Figures for the whole platform: the backend does not limit this role to one organization. */
export function SuperAdminDashboardPage() {
  const [now] = useState(() => new Date())
  const me = useMyDashboard()
  const finance = useFinanceDashboard()
  const platform = me.data?.admin
  const summary = finance.data?.summary

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now)} />
      <KpiGrid
        tiles={[
          { label: 'Active organizations', pending: me.isPending, value: platform?.totalOrganizations },
          { label: 'Students', pending: me.isPending, value: platform?.totalStudents },
          { label: 'Trainers', pending: me.isPending, value: platform?.totalTrainers },
          { label: 'Fees collected', pending: finance.isPending, value: summary && formatInr(summary.totalPaid) },
        ]}
        onRetry={
          me.isError || finance.isError
            ? () => {
                if (me.isError) void me.refetch()
                if (finance.isError) void finance.refetch()
              }
            : undefined
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <EnrollmentsCard today={now} />
        <RecentActivityCard to={`${home}/audit-log`} />
      </div>
      <OrganizationsCard to={`${home}/organizations`} />
    </div>
  )
}
