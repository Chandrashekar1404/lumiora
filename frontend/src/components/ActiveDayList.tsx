import type { ActiveDay } from '../api/types'
import { formatMinutes, shortDate } from '../lib/format'
import { BarList } from './dashboard/BarList'

/** Active time per day, newest first. Expects days oldest first, as the backend sends them. */
export function ActiveDayList({ days }: { days: ActiveDay[] }) {
  return (
    <BarList
      items={days.toReversed().map(d => ({
        key: d.date,
        label: `${shortDate(d.date)}, ${d.firstAt.slice(11, 16)} to ${d.lastAt.slice(11, 16)}`,
        count: d.minutes,
        display: formatMinutes(d.minutes),
      }))}
    />
  )
}
