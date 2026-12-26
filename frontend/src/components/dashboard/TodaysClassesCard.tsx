import { useTodaysClasses } from '../../api/timetable'
import { ClassList } from './ClassList'
import { classItem } from './classItem'
import { DashboardCard } from './DashboardCard'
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
      {list && <ClassList now={now} items={list.map(classItem)} />}
    </DashboardCard>
  )
}
