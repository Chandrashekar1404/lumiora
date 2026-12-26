import { attendanceLabel, useMyAttendance, useMyAttendanceSummary } from '../../api/attendance'
import type { AttendanceRecord } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { Badge, Card, type Column } from '../../components/ui'
import { formatPercent, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { attendanceBadge } from './attendanceBadge'

const columns: Column<AttendanceRecord>[] = [
  { key: 'date', header: 'Day', width: 120, render: r => shortDate(r.attendanceDate) },
  { key: 'batch', header: 'Batch', render: r => r.batchName },
  { key: 'status', header: 'Status', width: 112, render: r => <Badge status={attendanceBadge[r.status]}>{attendanceLabel[r.status]}</Badge> },
  { key: 'remarks', header: 'Remark', render: r => <span className="wrap-break-word whitespace-normal">{r.remarks ?? '—'}</span> },
]

/** A student's own attendance. */
export function MyAttendancePage() {
  const studentId = useAuth().user!.id
  const { page, setPage, clear } = useListParams([])
  const records = useMyAttendance(studentId, page)
  const summary = useMyAttendanceSummary(studentId)
  const s = summary.data
  const pending = summary.isPending

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Attendance" subtitle="Late counts as present, a half day as half" />
      <KpiGrid
        tiles={[
          { label: 'Attendance', pending, value: s && formatPercent(s.totalSessions > 0 ? s.attendancePercentage : null) },
          { label: 'Present', pending, value: s?.present },
          { label: 'Absent', pending, value: s?.absent },
          { label: 'Late or half day', pending, value: s && s.late + s.halfDay },
        ]}
        onRetry={summary.isError ? () => void summary.refetch() : undefined}
      />
      <Card>
        <PagedList
          query={records}
          columns={columns}
          getRowKey={r => r.id}
          minWidth={560}
          page={page}
          setPage={setPage}
          plural="attendance records"
          emptyTitle="No attendance recorded yet"
          filtered={false}
          onClearFilters={clear}
        />
      </Card>
    </div>
  )
}
