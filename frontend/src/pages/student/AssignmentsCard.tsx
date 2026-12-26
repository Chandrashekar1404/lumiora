import { dueState, useAssignmentsToSubmit } from '../../api/assignments'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { MAX_ROWS } from '../../components/dashboard/limits'
import { ListRow, RowList } from '../../components/dashboard/ListRow'
import { Badge, EmptyState } from '../../components/ui'
import { countLabel, shortDateTime } from '../../lib/format'

export function AssignmentsCard({ now, to }: { now: Date; to: string }) {
  const assignments = useAssignmentsToSubmit()
  const list = assignments.data

  return (
    <DashboardCard
      title="Assignments to submit"
      subtitle={list ? countLabel(list.length, 'assignment', 'assignments') : undefined}
      link={{ to, label: 'All assignments' }}
      query={assignments}
    >
      {list && list.length === 0 && <EmptyState title="Nothing to submit" />}
      {list && list.length > 0 && (
        <RowList>
          {list.slice(0, MAX_ROWS).map(a => {
            const due = dueState(a.dueDate, now)
            return (
              <ListRow key={a.id} title={a.title} detail={`${a.batchName} · due ${shortDateTime(a.dueDate)}`}>
                {due === 'overdue' && <Badge status="danger">Overdue</Badge>}
                {due === 'today' && <Badge status="warning">Due today</Badge>}
              </ListRow>
            )
          })}
        </RowList>
      )}
    </DashboardCard>
  )
}
