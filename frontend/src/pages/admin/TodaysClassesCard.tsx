import { useTodaysClasses } from '../../api/dashboard'
import { ClassList } from '../../components/dashboard/ClassList'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { countLabel } from '../../lib/format'

export function TodaysClassesCard({ now, to }: { now: Date; to: string }) {
  const classes = useTodaysClasses(now)
  const list = classes.data

  return (
    <DashboardCard
      title="Today's classes"
      subtitle={list ? countLabel(list.length, 'session', 'sessions') : 'Today'}
      link={{ to, label: 'Timetable' }}
      query={classes}
    >
      {list && (
        <ClassList
          now={now}
          items={list.map(c => ({
            id: c.id,
            startTime: c.startTime,
            endTime: c.endTime,
            title: `${c.courseName ?? c.batchName} · ${c.batchName}`,
            detail: `${c.trainerName ?? 'No trainer'} · ${c.room ?? 'No room'}`,
          }))}
        />
      )}
    </DashboardCard>
  )
}
