import { recordLabel, useAuditLog } from '../../api/auditLog'
import { useOrganizations } from '../../api/organizations'
import { findUsers, useUserName } from '../../api/people'
import { actionLabel } from '../../api/superAdmin'
import type { AuditEntry } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { Lookup } from '../../components/Lookup'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { StackedCell } from '../../components/StackedCell'
import { Card, Input, Select, type Column } from '../../components/ui'
import { knownDate, knownId, knownValue } from '../../lib/activeFilter'
import { countLabel, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'

const FILTERS = ['actorUserId', 'action', 'entityType', 'from', 'to'] as const
const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))
const actionOptions = toOptions(actionLabel)
const recordOptions = toOptions(recordLabel)

/** A newer backend may log records or actions this build does not know; those are shown as they are. */
const recordText = (e: AuditEntry) => (e.entityType ? [recordLabel[e.entityType] ?? e.entityType, e.entityId].filter(Boolean).join(' ') : '—')

/** Who did what, and when. Nothing here can be changed. */
export function AuditLogPage() {
  const isSuperAdmin = useAuth().user!.role === 'SUPER_ADMIN'
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const filters = {
    actorUserId: knownId(values.actorUserId),
    action: knownValue(values.action, actionOptions),
    entityType: knownValue(values.entityType, recordOptions),
    from: knownDate(values.from),
    to: knownDate(values.to),
  }
  const log = useAuditLog({ ...filters, page })
  const person = useUserName(filters.actorUserId)
  const organizations = useOrganizations(isSuperAdmin).data

  const columns: Column<AuditEntry>[] = [
    { key: 'when', header: 'When', width: 116, render: e => <StackedCell main={shortDate(e.createdAt.slice(0, 10))} sub={e.createdAt.slice(11, 16)} /> },
    { key: 'who', header: 'Who', width: 230, render: e => <span title={e.actorEmail ?? undefined}>{e.actorEmail ?? 'System'}</span> },
    { key: 'what', header: 'What', width: 142, render: e => actionLabel[e.action] ?? e.action },
    { key: 'record', header: 'Record', width: 136, render: recordText },
    { key: 'details', header: 'Details', render: e => <span className="wrap-anywhere whitespace-normal">{e.details ?? '—'}</span> },
  ]
  if (isSuperAdmin) {
    columns.splice(4, 0, {
      key: 'organization',
      header: 'Organization',
      width: 160,
      render: e => (e.organizationId ? (organizations?.find(o => o.id === e.organizationId)?.name ?? `#${e.organizationId}`) : '—'),
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Audit log" subtitle={log.data && countLabel(log.data.totalElements, 'entry', 'entries')} />
      <Card>
        <div className="mb-4 grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_170px_170px_150px_150px]">
          <Lookup
            label="Person"
            placeholder="Anyone. Type a name or email"
            queryKey={['users', 'any']}
            load={findUsers}
            selected={filters.actorUserId ? { value: filters.actorUserId, label: person } : null}
            onSelect={option => set('actorUserId', option?.value ?? '')}
          />
          <Select label="Action" placeholder="Any action" options={actionOptions} value={filters.action} onChange={e => set('action', e.target.value)} />
          <Select label="Record" placeholder="Any record" options={recordOptions} value={filters.entityType} onChange={e => set('entityType', e.target.value)} />
          <Input label="From" type="date" max={filters.to || undefined} value={filters.from} onChange={e => set('from', e.target.value)} />
          <Input label="To" type="date" min={filters.from || undefined} value={filters.to} onChange={e => set('to', e.target.value)} />
        </div>
        <PagedList
          query={log}
          columns={columns}
          getRowKey={e => e.id}
          minWidth={isSuperAdmin ? 1020 : 880}
          page={page}
          setPage={setPage}
          plural="entries"
          filtered={Object.values(filters).some(Boolean)}
          onClearFilters={clear}
        />
      </Card>
    </div>
  )
}
