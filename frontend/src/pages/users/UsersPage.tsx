import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useOrganizations } from '../../api/organizations'
import type { User } from '../../api/types'
import { useUsers } from '../../api/users'
import { useAuth } from '../../auth/authContext'
import { roleLabel, ROLES } from '../../auth/roles'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Button, Card, Select, type Column } from '../../components/ui'
import { activeOptions, knownId, knownValue } from '../../lib/activeFilter'
import { cn } from '../../lib/cn'
import { countLabel, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { UserActions } from './UserActions'
import { UserFormDialog } from './UserFormDialog'
import { UserStatusBadge } from './UserStatusBadge'

const FILTERS = ['role', 'status', 'search', 'organizationId'] as const

// The status filter has no "Locked": the usual lockout after failed sign-ins leaves the status Active, so the backend would not find it.
export function UsersPage() {
  const me = useAuth().user!
  const isSuperAdmin = me.role === 'SUPER_ADMIN'
  const [adding, setAdding] = useState(false)
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const organizations = useOrganizations(isSuperAdmin)

  const roleOptions = ROLES.filter(r => isSuperAdmin || r !== 'SUPER_ADMIN').map(r => ({ value: r, label: roleLabel(r) }))
  const role = knownValue(values.role, roleOptions)
  const status = knownValue(values.status, activeOptions)
  const organizationId = isSuperAdmin ? knownId(values.organizationId) : ''
  const users = useUsers({ role, status, search: values.search, organizationId, page })
  const data = users.data

  const columns: Column<User>[] = [
    { key: 'name', header: 'Name', render: u => <StackedCell main={u.fullName} sub={u.email} /> },
    isSuperAdmin
      ? {
          key: 'role',
          header: 'Role and organization',
          width: 190,
          render: u => <StackedCell main={roleLabel(u.role)} sub={u.organizationName ?? '—'} />,
        }
      : { key: 'role', header: 'Role', width: 112, render: u => roleLabel(u.role) },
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
          <Select label="Status" hideLabel placeholder="Any status" options={activeOptions} value={status} onChange={e => set('status', e.target.value)} />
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
        <PagedList
          query={users}
          columns={columns}
          getRowKey={u => u.id}
          minWidth={isSuperAdmin ? 880 : 800}
          page={page}
          setPage={setPage}
          plural="users"
          filtered={Boolean(role || status || values.search || organizationId)}
          onClearFilters={clear}
        />
      </Card>
    </div>
  )
}
