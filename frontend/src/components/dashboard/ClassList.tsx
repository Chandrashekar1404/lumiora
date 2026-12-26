import { classStatus, type ClassStatus } from '../../api/timetable'
import { Badge, EmptyState, type BadgeStatus } from '../ui'
import { RowList } from './ListRow'

const statusBadge: Record<ClassStatus, { label: string; status: BadgeStatus }> = {
  upcoming: { label: 'Upcoming', status: 'neutral' },
  inProgress: { label: 'In progress', status: 'accent' },
  finished: { label: 'Finished', status: 'success' },
}

export type ClassItem = { id: string | number; startTime: string; endTime: string; title: string; detail: string }

/** Today's classes, in the order given. */
export function ClassList({ items, now }: { items: ClassItem[]; now: Date }) {
  if (items.length === 0) return <EmptyState title="No classes today" />
  return (
    <RowList>
      {items.map(c => {
        const badge = statusBadge[classStatus(c, now)]
        return (
          <li key={c.id} className="flex items-center gap-4 py-3">
            <span className="w-12 shrink-0 font-mono text-[13px] text-ink">{c.startTime.slice(0, 5)}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm break-words text-ink">{c.title}</p>
              <p className="text-xs break-words text-ink-muted">{c.detail}</p>
            </div>
            <Badge status={badge.status} className="shrink-0">{badge.label}</Badge>
          </li>
        )
      })}
    </RowList>
  )
}
