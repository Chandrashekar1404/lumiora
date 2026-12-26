import { useOrganizations } from '../../api/organizations'
import type { Organization } from '../../api/types'
import { DashboardCard } from '../../components/dashboard/DashboardCard'
import { MAX_ROWS } from '../../components/dashboard/limits'
import { Badge, EmptyState, Table, type Column } from '../../components/ui'
import { countLabel } from '../../lib/format'

const columns: Column<Organization>[] = [
  { key: 'name', header: 'Name', render: o => o.name },
  { key: 'code', header: 'Code', render: o => o.code, mono: true, width: 160 },
  {
    key: 'status',
    header: 'Status',
    width: 122,
    render: o => (o.active ? <Badge status="success">Active</Badge> : <Badge>Inactive</Badge>),
  },
]

export function OrganizationsCard({ to }: { to: string }) {
  const organizations = useOrganizations()
  const list = organizations.data

  return (
    <DashboardCard
      title="Organizations"
      subtitle={list ? countLabel(list.length, 'organization', 'organizations') : undefined}
      link={{ to, label: 'View all' }}
      query={organizations}
    >
      {list && (
        <Table
          columns={columns}
          rows={list.slice(0, MAX_ROWS)}
          getRowKey={o => o.id}
          minWidth={480}
          empty={<EmptyState title="No organizations yet" />}
        />
      )}
    </DashboardCard>
  )
}
