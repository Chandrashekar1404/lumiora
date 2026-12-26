import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useOrganizations } from '../../api/organizations'
import type { User } from '../../api/types'
import { useUsers } from '../../api/users'
import { useAuth } from '../../auth/authContext'
import { roleLabel, ROLES } from '../../auth/roles'
import { CardError } from '../../components/dashboard/CardError'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { Button, Card, EmptyState, Pager, Select, Table, type Column } from '../../components/ui'
import { cn } from '../../lib/cn'
import { countLabel, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { UserActions } from './UserActions'
import { UserFormDialog } from './UserFormDialog'
import { UserStatusBadge } from './UserStatusBadge'

const FILTERS = ['role', 'status', 'search', 'organizationId'] as const

// No "Locked": the usual lockout after failed sign-ins leaves the status Active, so the backend would not find it.
const statusOptions = [{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]

/** A value typed into the URL that the backend would refuse counts as no filter. */
const known = (value: string, options: { value: string }[]) => (options.some(o => o.value === value) ? value : '')

export function UsersPage() {
  const me = useAuth().user!
  const isSuperAdmin = me.role === 'SUPER_ADMIN'
  const [adding, setAdding] = useState(false)
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const organizations = useOrganizations(isSuperAdmin)

  const roleOptions = ROLES.filter(r => isSuperAdmin || r !== 'SUPER_ADMIN').map(r => ({ value: r, label: roleLabel(r) }))
  const role = known(values.role, roleOptions)
  const status = known(values.status, statusOptions)
  const organizationId = isSuperAdmin && /^\d+$/.test(values.organizationId) ? values.organizationId : ''
  const users = useUsers({ role, status, search: values.search, organizationId, page })
  const data = users.data
  const filtered = Boolean(role || status || values.search || organizationId)

  // The last user of the last page is gone, e.g. deactivated while filtering by Active.
  const lastPage = data && !users.isPlaceholderData && data.content.length === 0 && page > 0 ? Math.max(data.totalPages - 1, 0) : null
  useEffect(() => {
    if (lastPage !== null && lastPage < page) setPage(lastPage, { replace: true })
  })

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Name',
      render: u => (
        <>
          <div className="truncate" title={u.fullName}>{u.fullName}</div>
          <div className="truncate text-xs text-ink-muted" title={u.email}>{u.email}</div>
        </>
      ),
    },
    { key: 'role', header: 'Role', width: 112, render: u => roleLabel(u.role) },
    ...(isSuperAdmin
      ? [{ key: 'organization', header: 'Organization', width: 170, render: (u: User) => u.organizationName ?? '—' }]
      : []),
    { key: 'phone', header: 'Phone', width: 132, render: u => u.phone ?? '—' },
    { key: 'status', header: 'Status', width: 104, render: u => <UserStatusBadge user={u} /> },
    { key: 'lastLogin', header: 'Last sign-in', width: 118, render: u => (u.lastLoginAt ? shortDate(u.lastLoginAt) : 'Never') },
    { key: 'actions', header: 'Actions', width: 96, align: 'right', render: u => <UserActions user={u} isSelf={u.id === me.id} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Users"
        subtitle={data && countLabel(data.totalElements, 'user', 'users')}
        actions={<Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setAdding(true)}>Add user</Button>}
      />
      {adding && <UserFormDialog onClose={() => setAdding(false)} />}
      <Card>
        <div className={cn('mb-4 grid gap-3 sm:grid-cols-2', isSuperAdmin ? 'lg:grid-cols-[1fr_160px_150px_200px]' : 'lg:grid-cols-[1fr_180px_180px]')}>
          <SearchBox label="Search users" placeholder="Name, email or phone" value={values.search} onChange={v => set('search', v)} />
          <Select label="Role" hideLabel placeholder="All roles" options={roleOptions} value={role} onChange={e => set('role', e.target.value)} />
          <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={status} onChange={e => set('status', e.target.value)} />
          {isSuperAdmin && (
            <Select
              label="Organization"
              hideLabel
              placeholder="All organizations"
              options={(organizations.data ?? []).map(o => ({ value: String(o.id), label: o.name }))}
              value={organizationId}
              onChange={e => set('organizationId', e.target.value)}
            />
          )}
        </div>
        {users.isError ? (
          <CardError onRetry={() => void users.refetch()} />
        ) : (
          <div aria-busy={users.isFetching} className={cn(users.isPlaceholderData && 'opacity-60')}>
            <Table
              columns={columns}
              rows={data?.content ?? []}
              getRowKey={u => u.id}
              loading={users.isPending || lastPage !== null}
              minWidth={isSuperAdmin ? 900 : 760}
              empty={
                filtered ? (
                  <EmptyState title="No users match these filters" action={<Button size="sm" variant="secondary" onClick={clear}>Clear filters</Button>} />
                ) : (
                  <EmptyState title="No users yet" />
                )
              }
            />
            {data && <Pager page={data.page} size={data.size} totalPages={data.totalPages} totalElements={data.content.length ? data.totalElements : 0} onPage={setPage} />}
          </div>
        )}
      </Card>
    </div>
  )
}
