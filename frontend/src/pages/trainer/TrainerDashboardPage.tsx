import { useState } from 'react'
import { useMyDashboard } from '../../api/dashboard'
import { roleHome } from '../../auth/roles'
import { CardLink } from '../../components/dashboard/CardLink'
import { ClassList } from '../../components/dashboard/ClassList'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { MAX_ROWS } from '../../components/dashboard/limits'
import { ListRow, RowList } from '../../components/dashboard/ListRow'
import { UpcomingExamsCard } from '../../components/dashboard/UpcomingExamsCard'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/ui'
import { countLabel, dashboardSubtitle } from '../../lib/format'

const home = roleHome('TRAINER')

function attendanceText(missing: number | undefined): string | undefined {
  return missing ? `${countLabel(missing, 'batch needs', 'batches need')} attendance` : undefined
}

export function TrainerDashboardPage() {
  const [now] = useState(() => new Date())
  const me = useMyDashboard()
  const trainer = me.data?.trainer
  const classes = trainer?.todaysClasses
  const missing = trainer?.attendancePendingToday
  const pending = me.isPending

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now, attendanceText(missing?.length))} />
      <KpiGrid
        tiles={[
          // Upcoming and ongoing batches; "Active" on the admin dashboard means ongoing only.
          { label: 'Open batches', pending, value: trainer?.activeBatches },
          { label: 'Students', pending, value: trainer?.students },
          { label: 'Upcoming exams', pending, value: trainer?.upcomingExams },
          { label: 'Submissions to grade', pending, value: trainer?.submissionsToGrade },
        ]}
        onRetry={me.isError ? () => void me.refetch() : undefined}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <DashboardCard
          title="Today's classes"
          subtitle={classes ? countLabel(classes.length, 'session', 'sessions') : 'Today'}
          link={{ to: `${home}/timetable`, label: 'Timetable' }}
          query={me}
        >
          {classes && (
            <ClassList
              now={now}
              items={classes.map(c => ({
                id: `${c.batchId}-${c.startTime}`,
                startTime: c.startTime,
                endTime: c.endTime,
                title: c.batchName,
                detail: [c.topic, c.room ?? 'No room'].filter(Boolean).join(' · '),
              }))}
            />
          )}
        </DashboardCard>
        <DashboardCard
          title="Attendance to mark"
          subtitle="Running batches with nothing recorded today"
          link={{ to: `${home}/attendance`, label: 'Attendance' }}
          query={me}
        >
          {missing && missing.length === 0 && <EmptyState title="Attendance is up to date" />}
          {missing && missing.length > 0 && (
            <RowList>
              {missing.slice(0, MAX_ROWS).map(b => (
                <ListRow key={b.batchId} title={b.batchName}>
                  <CardLink to={`${home}/attendance?batchId=${b.batchId}`} label={`Mark attendance of ${b.batchName}`}>Mark</CardLink>
                </ListRow>
              ))}
            </RowList>
          )}
        </DashboardCard>
      </div>
      <UpcomingExamsCard today={now} to={`${home}/exams`} />
    </div>
  )
}
