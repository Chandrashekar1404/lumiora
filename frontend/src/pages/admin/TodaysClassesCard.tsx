import { classStatus, useTodaysClasses, type ClassStatus } from '../../api/dashboard'
import { roleHome } from '../../auth/roles'
import { Badge, Card, EmptyState, type BadgeStatus } from '../../components/ui'
import { CardError } from './CardError'
import { CardLink } from './CardLink'

const statusBadge: Record<ClassStatus, { label: string; status: BadgeStatus }> = {
  upcoming: { label: 'Upcoming', status: 'neutral' },
  inProgress: { label: 'In progress', status: 'accent' },
  finished: { label: 'Finished', status: 'success' },
}

export function TodaysClassesCard({ now }: { now: Date }) {
  const classes = useTodaysClasses(now)
  const list = classes.data
  const subtitle = list ? `${list.length} ${list.length === 1 ? 'session' : 'sessions'}` : 'Today'

  return (
    <Card
      title="Today's classes"
      subtitle={subtitle}
      actions={<CardLink to={`${roleHome('ADMIN')}/timetable`}>Timetable</CardLink>}
    >
      {classes.isError && <CardError onRetry={() => void classes.refetch()} />}
      {classes.isPending && <div aria-hidden className="h-48 animate-pulse rounded-md bg-canvas" />}
      {list && list.length === 0 && <EmptyState title="No classes today" />}
      {list && list.length > 0 && (
        <ul className="-my-1 divide-y divide-line">
          {list.map(c => {
            const badge = statusBadge[classStatus(c, now)]
            return (
              <li key={c.id} className="flex items-center gap-4 py-3">
                <span className="w-12 shrink-0 font-mono text-[13px] text-ink">{c.startTime.slice(0, 5)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{`${c.courseName ?? c.batchName} · ${c.batchName}`}</p>
                  <p className="truncate text-xs text-ink-muted">{`${c.trainerName ?? 'No trainer'} · ${c.room ?? 'No room'}`}</p>
                </div>
                <Badge status={badge.status} className="shrink-0">{badge.label}</Badge>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
