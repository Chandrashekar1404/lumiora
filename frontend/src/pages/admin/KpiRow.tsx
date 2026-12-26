import type { ReactNode } from 'react'
import { useFinanceDashboard, useMyDashboard } from '../../api/dashboard'
import { StatTile } from '../../components/ui'
import { formatInr, formatPercent } from '../../lib/format'
import { CardError } from './CardError'

const skeleton = <span aria-hidden className="inline-block h-7 w-16 animate-pulse rounded bg-canvas" />

export function KpiRow() {
  const me = useMyDashboard()
  const finance = useFinanceDashboard()
  const admin = me.data?.admin
  const summary = finance.data?.summary

  // With no attendance records the backend sends 0, which would read as "everyone was absent".
  const hasAttendance = Object.values(admin?.attendanceLast30Days ?? {}).some(n => n > 0)

  const value = (pending: boolean, v: ReactNode | undefined) => (pending ? skeleton : (v ?? '—'))

  return (
    <section aria-label="Key figures" className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Students" value={value(me.isPending, admin?.totalStudents)} />
        <StatTile label="Active batches" value={value(me.isPending, admin && (admin.batchesByStatus.ONGOING ?? 0))} />
        <StatTile
          label="Attendance, last 30 days"
          value={value(me.isPending, admin && formatPercent(hasAttendance ? admin.attendancePercentageLast30Days : null))}
        />
        <StatTile label="Overdue fees" value={value(finance.isPending, summary && formatInr(summary.overdueAmount))} />
      </div>
      {(me.isError || finance.isError) && (
        <CardError
          onRetry={() => {
            if (me.isError) void me.refetch()
            if (finance.isError) void finance.refetch()
          }}
        />
      )}
    </section>
  )
}
