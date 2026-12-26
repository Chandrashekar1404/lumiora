import { actionLabel, useRecentActivity } from '../../api/superAdmin'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { ListRow, RowList } from '../../components/dashboard/ListRow'
import { EmptyState } from '../../components/ui'
import { shortDateTime } from '../../lib/format'

export function RecentActivityCard({ to }: { to: string }) {
  const activity = useRecentActivity()
  const list = activity.data

  return (
    <DashboardCard title="Recent activity" subtitle="All organizations" link={{ to, label: 'Audit log' }} query={activity}>
      {list && list.length === 0 && <EmptyState title="No activity yet" />}
      {list && list.length > 0 && (
        <RowList>
          {list.map(e => (
            <ListRow
              key={e.id}
              // A newer backend may send an action this build does not know.
              title={[actionLabel[e.action] ?? e.action, e.entityType].filter(Boolean).join(' · ')}
              detail={`${e.actorEmail ?? 'Unknown user'} · ${shortDateTime(e.createdAt)}`}
            />
          ))}
        </RowList>
      )}
    </DashboardCard>
  )
}
