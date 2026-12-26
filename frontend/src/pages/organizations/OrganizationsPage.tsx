import { Pencil, Plus, Power, PowerOff, Users } from 'lucide-react'
import { useState } from 'react'
import { setOrganizationActive, useOrganizations } from '../../api/organizations'
import type { Organization } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { ActiveDialog } from '../../components/ActiveDialog'
import { CardError } from '../../components/dashboard/CardError'
import { IconButton, IconLink } from '../../components/IconButton'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, EmptyState, Select, Table, type Column } from '../../components/ui'
import { activeOptions, knownValue } from '../../lib/activeFilter'
import { countLabel } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { OrganizationFormDialog } from './OrganizationFormDialog'

const FILTERS = ['search', 'status'] as const

/** The reply holds every organization, so filtering happens here. */
function matches(o: Organization, search: string, status: string): boolean {
  const text = search.toLowerCase()
  if (status && o.active !== (status === 'ACTIVE')) return false
  return o.name.toLowerCase().includes(text) || o.code.toLowerCase().includes(text)
}

export function OrganizationsPage() {
  const organizations = useOrganizations()
  const { values, set, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<{ dialog: 'add' } | { dialog: 'edit' | 'active'; organization: Organization } | null>(null)
  const close = () => setOpen(null)

  const status = knownValue(values.status, activeOptions)
  const all = organizations.data
  const rows = (all ?? []).filter(o => matches(o, values.search, status))

  const columns: Column<Organization>[] = [
    { key: 'name', header: 'Name', render: o => <StackedCell main={o.name} sub={o.email || 'No email'} /> },
    { key: 'code', header: 'Code', width: 150, mono: true, render: o => o.code },
    { key: 'phone', header: 'Phone', width: 132, render: o => o.phone || '—' },
    { key: 'status', header: 'Status', width: 104, render: o => (o.active ? <Badge status="success">Active</Badge> : <Badge>Inactive</Badge>) },
    {
      key: 'actions',
      header: 'Actions',
      width: 124,
      align: 'right',
      render: o => (
        <>
          <IconLink label={`Users of ${o.name}`} icon={Users} to={`${roleHome('SUPER_ADMIN')}/users?organizationId=${o.id}`} />
          <IconButton label={`Edit ${o.name}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', organization: o })} />
          <IconButton
            label={`${o.active ? 'Deactivate' : 'Activate'} ${o.name}`}
            icon={o.active ? PowerOff : Power}
            onClick={() => setOpen({ dialog: 'active', organization: o })}
          />
        </>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Organizations"
        subtitle={all && countLabel(all.length, 'organization', 'organizations')}
        actions={<Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add organization</Button>}
      />
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_180px]">
          <SearchBox label="Search organizations" placeholder="Name or code" value={values.search} onChange={v => set('search', v)} />
          <Select label="Status" hideLabel placeholder="Any status" options={activeOptions} value={status} onChange={e => set('status', e.target.value)} />
        </div>
        {organizations.isError ? (
          <CardError onRetry={() => void organizations.refetch()} />
        ) : (
          <Table
            columns={columns}
            rows={rows}
            getRowKey={o => o.id}
            loading={organizations.isPending}
            minWidth={780}
            empty={
              all?.length ? (
                <EmptyState title="No organizations match these filters" action={<Button size="sm" variant="secondary" onClick={clear}>Clear filters</Button>} />
              ) : (
                <EmptyState title="No organizations yet" />
              )
            }
          />
        )}
      </Card>

      {open?.dialog === 'add' && <OrganizationFormDialog onClose={close} />}
      {open?.dialog === 'edit' && <OrganizationFormDialog organization={open.organization} onClose={close} />}
      {open?.dialog === 'active' && (
        <ActiveDialog
          name={open.organization.name}
          active={open.organization.active}
          whenDeactivating={`Everyone in ${open.organization.name} will be signed out and can't sign in until you activate it again. Its records are kept.`}
          whenActivating="Its active users can sign in again."
          setActive={active => setOrganizationActive(open.organization.id, active)}
          onClose={close}
        />
      )}
    </div>
  )
}
