import { useFollowUpsDue } from '../../api/counselor'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { ListRow, RowList } from '../../components/dashboard/ListRow'
import { Badge, EmptyState } from '../../components/ui'
import { countLabel, localIsoDate } from '../../lib/format'

export function FollowUpsCard({ today, to }: { today: Date; to: string }) {
  const followUps = useFollowUpsDue()
  const page = followUps.data
  const todayIso = localIsoDate(today)

  return (
    <DashboardCard
      title="Follow-ups due"
      subtitle={page ? countLabel(page.totalElements, 'lead', 'leads') : undefined}
      link={{ to, label: 'All leads' }}
      query={followUps}
    >
      {page && page.content.length === 0 && <EmptyState title="No follow-ups due" />}
      {page && page.content.length > 0 && (
        <RowList>
          {page.content.map(l => (
            <ListRow
              key={l.id}
              title={[l.firstName, l.lastName].filter(Boolean).join(' ')}
              detail={[l.courseName ?? 'No course chosen', l.phone].filter(Boolean).join(' · ')}
            >
              {l.followUpDate && l.followUpDate < todayIso ? (
                <Badge status="danger">Overdue</Badge>
              ) : (
                <Badge status="warning">Today</Badge>
              )}
            </ListRow>
          ))}
        </RowList>
      )}
    </DashboardCard>
  )
}
