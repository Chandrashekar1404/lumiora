import { Megaphone } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { markAllRead, markRead, useNotifications } from '../../api/notifications'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { CardError } from '../../components/dashboard/CardError'
import { PageHeader } from '../../components/PageHeader'
import { Button, Card, EmptyState, Tabs } from '../../components/ui'
import { cn } from '../../lib/cn'
import { countLabel, shortDateTime } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { AnnouncementDialog } from './AnnouncementDialog'

const STEP = 30
const FILTERS = ['view'] as const

export function NotificationsPage() {
  const role = useAuth().user!.role
  const canSend = role === 'ADMIN' || role === 'SUPER_ADMIN'
  const here = `${roleHome(role)}/notifications`
  const onlyUnread = useListParams(FILTERS).values.view === 'unread'
  const [limit, setLimit] = useState(STEP)
  const [writing, setWriting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const invalidateAll = useInvalidateAll()

  const query = useNotifications()
  const all = query.data ?? []
  const unread = all.filter(n => !n.read)
  const rows = onlyUnread ? unread : all

  async function mark(request: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await request()
      // The bell counts them too.
      await invalidateAll()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        subtitle={query.data && (unread.length > 0 ? countLabel(unread.length, 'unread', 'unread') : 'All read')}
        actions={canSend && <Button leftIcon={<Megaphone aria-hidden className="size-4" />} onClick={() => setWriting(true)}>Send announcement</Button>}
      />
      <Tabs
        label="Show"
        items={[
          { to: here, label: 'All', current: !onlyUnread },
          { to: `${here}?view=unread`, label: 'Unread', current: onlyUnread },
        ]}
      />
      <Card>
        {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
        {unread.length > 0 && (
          <div className="mb-2 flex justify-end">
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => void mark(markAllRead)}>Mark all as read</Button>
          </div>
        )}
        {query.isError && <CardError onRetry={() => void query.refetch()} />}
        {query.isPending && <div aria-hidden className="h-64 animate-pulse rounded-md bg-canvas" />}
        {query.data && rows.length === 0 && <EmptyState title={onlyUnread ? 'No unread notifications' : 'No notifications yet'} />}
        {rows.length > 0 && (
          <ul aria-label="Notifications" className="divide-y divide-line">
            {rows.slice(0, limit).map(n => (
              <li key={n.id} className="flex items-start gap-3 py-4">
                <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', !n.read && 'bg-accent')} />
                <div className="min-w-0 flex-1">
                  {!n.read && <span className="sr-only">Unread</span>}
                  <p className={cn('text-sm wrap-anywhere text-ink', !n.read && 'font-medium')}>{n.title}</p>
                  <p className="mt-0.5 text-sm wrap-anywhere whitespace-pre-line text-ink-muted">{n.message}</p>
                  <p className="mt-1 text-xs text-ink-muted">{shortDateTime(n.createdAt)}</p>
                </div>
                {!n.read && (
                  <Button variant="ghost" size="sm" disabled={busy} aria-label={`Mark ${n.title} as read`} onClick={() => void mark(() => markRead(n.id))}>
                    Mark as read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {rows.length > limit && (
          <div className="mt-4 flex justify-center">
            <Button variant="secondary" size="sm" onClick={() => setLimit(l => l + STEP)}>Show more</Button>
          </div>
        )}
      </Card>
      {writing && <AnnouncementDialog onClose={() => setWriting(false)} />}
    </div>
  )
}
