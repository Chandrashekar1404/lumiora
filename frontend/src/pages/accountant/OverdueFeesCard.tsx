import { useOverdueFees } from '../../api/accountant'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { ListRow, RowList } from '../../components/dashboard/ListRow'
import { EmptyState } from '../../components/ui'
import { countLabel, formatMoney, shortDate } from '../../lib/format'

export function OverdueFeesCard({ to }: { to: string }) {
  const fees = useOverdueFees()
  const page = fees.data

  return (
    <DashboardCard
      title="Overdue fees"
      subtitle={page ? countLabel(page.totalElements, 'fee account', 'fee accounts') : undefined}
      link={{ to, label: 'All overdue' }}
      query={fees}
    >
      {page && page.content.length === 0 && <EmptyState title="No overdue fees" />}
      {page && page.content.length > 0 && (
        <RowList>
          {page.content.map(f => (
            <ListRow key={f.id} title={f.studentName} detail={f.dueDate ? `${f.batchName} · due ${shortDate(f.dueDate)}` : f.batchName}>
              {formatMoney(f.balanceAmount)}
            </ListRow>
          ))}
        </RowList>
      )}
    </DashboardCard>
  )
}
