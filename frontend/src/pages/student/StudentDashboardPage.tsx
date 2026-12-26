import { useState } from 'react'
import { useMyDashboard } from '../../api/dashboard'
import { useMyClassesToday } from '../../api/timetable'
import { roleHome } from '../../auth/roles'
import { classItem } from '../../components/dashboard/classItem'
import { ClassList } from '../../components/dashboard/ClassList'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { UpcomingExamsCard } from '../../components/dashboard/UpcomingExamsCard'
import { PageHeader } from '../../components/PageHeader'
import { Card, EmptyState } from '../../components/ui'
import { countLabel, dashboardSubtitle, formatMoney, formatPercent, localIsoDate, shortDate } from '../../lib/format'
import { AssignmentsCard } from './AssignmentsCard'

const home = roleHome('STUDENT')

function feeText(dueDate: string | null | undefined, now: Date): string | undefined {
  if (!dueDate) return undefined
  return dueDate < localIsoDate(now) ? `Fee overdue since ${shortDate(dueDate)}` : `Next fee due ${shortDate(dueDate)}`
}

function MyClassesCard({ now }: { now: Date }) {
  const classes = useMyClassesToday(now)
  const list = classes.data
  return (
    <DashboardCard
      title="Today's classes"
      subtitle={list ? countLabel(list.length, 'session', 'sessions') : 'Today'}
      link={{ to: `${home}/timetable`, label: 'Timetable' }}
      query={classes}
    >
      {list && <ClassList now={now} items={list.map(classItem)} />}
    </DashboardCard>
  )
}

export function StudentDashboardPage() {
  const [now] = useState(() => new Date())
  const me = useMyDashboard()
  const student = me.data?.student
  const pending = me.isPending

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now, feeText(student?.nextFeeDueDate, now))} />
      <KpiGrid
        tiles={[
          {
            label: 'Attendance',
            pending,
            // With no classes recorded the backend sends 0, which would read as "always absent".
            value: student && formatPercent(student.attendance.totalSessions > 0 ? student.attendance.attendancePercentage : null),
          },
          { label: 'Fees to pay', pending, value: student && formatMoney(student.outstandingFees) },
          { label: 'Upcoming exams', pending, value: student?.upcomingExams },
          { label: 'Assignments to submit', pending, value: student?.pendingAssignments },
        ]}
        onRetry={me.isError ? () => void me.refetch() : undefined}
      />
      {student?.activeEnrollments === 0 && (
        <Card>
          <EmptyState
            title="No active enrollment"
            description="Your classes, assignments and exams appear here once your institute enrolls you."
          />
        </Card>
      )}
      {student && student.activeEnrollments > 0 && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <MyClassesCard now={now} />
            <AssignmentsCard now={now} to={`${home}/assignments`} />
          </div>
          <UpcomingExamsCard today={now} to={`${home}/exams`} />
        </>
      )}
    </div>
  )
}
