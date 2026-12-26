import { useUpcomingExams } from '../../api/dashboard'
import { countLabel, shortDate } from '../../lib/format'
import { EmptyState } from '../ui'
import { DashboardCard } from './DashboardCard'
import { MAX_ROWS } from './limits'
import { ListRow, RowList } from './ListRow'

export function UpcomingExamsCard({ today, to }: { today: Date; to: string }) {
  const exams = useUpcomingExams(today)
  const list = exams.data

  return (
    <DashboardCard
      title="Upcoming exams"
      subtitle={list ? countLabel(list.length, 'exam', 'exams') : undefined}
      link={{ to, label: 'All exams' }}
      query={exams}
    >
      {list && list.length === 0 && <EmptyState title="No upcoming exams" />}
      {list && list.length > 0 && (
        <RowList>
          {list.slice(0, MAX_ROWS).map(e => (
            <ListRow key={e.id} title={e.name} detail={e.batchName}>{shortDate(e.examDate)}</ListRow>
          ))}
        </RowList>
      )}
    </DashboardCard>
  )
}
