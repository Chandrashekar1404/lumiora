import { useFinanceDashboard, useMyDashboard } from '../../api/dashboard'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { formatInr, formatPercent } from '../../lib/format'

export function KpiRow() {
  const me = useMyDashboard()
  const finance = useFinanceDashboard()
  const admin = me.data?.admin
  const summary = finance.data?.summary

  // With no attendance records the backend sends 0, which would read as "everyone was absent".
  const hasAttendance = Object.values(admin?.attendanceLast30Days ?? {}).some(n => n > 0)

  return (
    <KpiGrid
      tiles={[
        { label: 'Students', pending: me.isPending, value: admin?.totalStudents },
        { label: 'Active batches', pending: me.isPending, value: admin && (admin.batchesByStatus.ONGOING ?? 0) },
        {
          label: 'Attendance, last 30 days',
          pending: me.isPending,
          value: admin && formatPercent(hasAttendance ? admin.attendancePercentageLast30Days : null),
        },
        { label: 'Overdue fees', pending: finance.isPending, value: summary && formatInr(summary.overdueAmount) },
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
  )
}
