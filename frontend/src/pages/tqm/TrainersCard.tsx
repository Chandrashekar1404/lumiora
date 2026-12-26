import type { UseQueryResult } from '@tanstack/react-query'
import type { TrainerPerformance } from '../../api/types'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { MAX_ROWS } from '../../components/dashboard/limits'
import { ListRow, RowList } from '../../components/dashboard/ListRow'
import { EmptyState } from '../../components/ui'
import { countLabel, formatPercent } from '../../lib/format'

export function TrainersCard({ query, to }: { query: UseQueryResult<TrainerPerformance[]>; to: string }) {
  const busiest = query.data?.toSorted((a, b) => b.classesRecorded - a.classesRecorded).slice(0, MAX_ROWS)
  return (
    <DashboardCard title="Trainers this month" subtitle="Most classes first, with students' attendance" link={{ to, label: 'Performance' }} query={query}>
      {busiest?.length === 0 && <EmptyState title="No trainers yet" />}
      {busiest && busiest.length > 0 && (
        <RowList>
          {busiest.map(t => (
            <ListRow
              key={t.trainerId}
              title={t.name}
              detail={`${countLabel(t.classesRecorded, 'class', 'classes')} recorded · ${countLabel(t.activeBatches, 'active batch', 'active batches')}`}
            >
              {formatPercent(t.attendancePercentage)}
            </ListRow>
          ))}
        </RowList>
      )}
    </DashboardCard>
  )
}
