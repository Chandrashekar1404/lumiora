import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { findBatches, useBatch } from '../../api/batches'
import { feeStatusLabel, useFees } from '../../api/fees'
import type { FeeAccount, FeeStatus } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { Lookup } from '../../components/Lookup'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Button, Card, Select, type Column } from '../../components/ui'
import { knownId, knownValue } from '../../lib/activeFilter'
import { countLabel, formatMoney, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { FeeBadge } from './FeeBadge'
import { FeeFormDialog } from './FeeFormDialog'
import { FeeTabs } from './FeeTabs'

const FILTERS = ['search', 'batchId', 'status'] as const
const statusOptions = [{ value: 'OVERDUE', label: 'Overdue' }, ...Object.entries(feeStatusLabel).map(([value, label]) => ({ value, label }))]

/** Every fee of the organization, for admins and accountants. */
export function FeesPage() {
  const home = `${roleHome(useAuth().user!.role)}/fees`
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const [adding, setAdding] = useState(false)

  const batchId = knownId(values.batchId)
  const status = knownValue(values.status, statusOptions) as FeeStatus | 'OVERDUE' | ''
  const fees = useFees({ search: values.search, batchId, status, page })
  const batch = useBatch(batchId)
  const batchName = batch.data?.name ?? (batch.isError ? 'Unknown batch' : 'Loading…')

  const columns: Column<FeeAccount>[] = [
    {
      key: 'student',
      header: 'Student',
      render: f => (
        <>
          <Link to={`${home}/${f.id}`} title={f.studentName} className="font-medium text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset">
            {f.studentName}
          </Link>
          <div className="truncate text-xs text-ink-muted" title={f.studentEmail}>{f.studentEmail}</div>
        </>
      ),
    },
    { key: 'batch', header: 'Batch', width: 244, render: f => <StackedCell main={f.batchName} sub={f.courseName ?? ''} /> },
    { key: 'payable', header: 'Fee', width: 112, align: 'right', render: f => formatMoney(f.payableAmount) },
    { key: 'paid', header: 'Paid', width: 112, align: 'right', render: f => formatMoney(f.amountPaid) },
    { key: 'balance', header: 'Balance', width: 112, align: 'right', render: f => (f.active ? formatMoney(f.balanceAmount) : '—') },
    { key: 'due', header: 'Due', width: 112, render: f => (f.dueDate ? shortDate(f.dueDate) : '—') },
    { key: 'status', header: 'Status', width: 116, render: f => <FeeBadge fee={f} /> },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Fees & payments"
        subtitle={fees.data && countLabel(fees.data.totalElements, 'fee', 'fees')}
        actions={<Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setAdding(true)}>Add fee</Button>}
      />
      <FeeTabs />
      <Card>
        <div className="mb-4 grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_170px]">
          <SearchBox label="Search fees" placeholder="Student name or email" value={values.search} onChange={v => set('search', v)} />
          <Lookup
            label="Batch"
            hideLabel
            placeholder="All batches. Type a name or code"
            queryKey={['batches', 'any']}
            load={findBatches}
            selected={batchId ? { value: batchId, label: batchName } : null}
            onSelect={option => set('batchId', option?.value ?? '')}
          />
          <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={status} onChange={e => set('status', e.target.value)} />
        </div>
        <PagedList
          query={fees}
          columns={columns}
          getRowKey={f => f.id}
          minWidth={1010}
          page={page}
          setPage={setPage}
          plural="fees"
          filtered={Boolean(values.search || batchId || status)}
          onClearFilters={clear}
        />
      </Card>
      {adding && <FeeFormDialog onClose={() => setAdding(false)} />}
    </div>
  )
}
