import { useActiveDays } from '../../api/performance'
import { useAuth } from '../../auth/authContext'
import { ActiveDayList } from '../../components/ActiveDayList'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { MAX_ROWS } from '../../components/dashboard/limits'
import { EmptyState } from '../../components/ui'
import { formatMinutes, localIsoDate } from '../../lib/format'

/** The counselor's own figure, the same one their team leader sees. */
export function ActiveTimeCard({ today }: { today: Date }) {
  const range = { from: localIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: localIsoDate(today) }
  const days = useActiveDays(useAuth().user!.id, range)
  const total = days.data?.reduce((sum, d) => sum + d.minutes, 0)

  return (
    <DashboardCard title="Your active time" subtitle={total === undefined ? undefined : `This month · ${formatMinutes(total)}`} query={days}>
      {days.data?.length === 0 && <EmptyState title="No active time yet this month" />}
      {days.data && days.data.length > 0 && <ActiveDayList days={days.data.slice(-MAX_ROWS)} />}
      <p className="mt-5 text-xs text-ink-muted">
        Counted while you click, type or scroll in Lumiora, not during calls. What you do is not recorded. Your team leader and admin see this time too.
      </p>
    </DashboardCard>
  )
}
