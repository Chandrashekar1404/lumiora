import type { UseQueryResult } from '@tanstack/react-query'
import type { CounselorPerformance } from '../../api/types'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { MAX_ROWS } from '../../components/dashboard/limits'
import { ListRow, RowList } from '../../components/dashboard/ListRow'
import { EmptyState } from '../../components/ui'
import { formatMinutes } from '../../lib/format'

export function CounselorsCard({ query, to }: { query: UseQueryResult<CounselorPerformance[]>; to: string }) {
  const best = query.data?.toSorted((a, b) => b.converted - a.converted).slice(0, MAX_ROWS)
  return (
    <DashboardCard title="Counselors this month" subtitle="Most conversions first, with active time" link={{ to, label: 'Performance' }} query={query}>
      {best?.length === 0 && <EmptyState title="No counselors yet" />}
      {best && best.length > 0 && (
        <RowList>
          {best.map(c => (
            <ListRow key={c.counselorId} title={c.name} detail={`${c.received} received · ${c.converted} converted`}>
              {formatMinutes(c.activeMinutes)}
            </ListRow>
          ))}
        </RowList>
      )}
    </DashboardCard>
  )
}
