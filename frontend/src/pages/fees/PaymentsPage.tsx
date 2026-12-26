import { Link } from 'react-router'
import { downloadReceipt, paymentMethodLabel, paymentStatusLabel, usePayments } from '../../api/payments'
import type { Payment } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { Card, Input, Select, type Column } from '../../components/ui'
import { knownDate, knownValue } from '../../lib/activeFilter'
import { countLabel } from '../../lib/format'
import { useDownload } from '../../lib/useDownload'
import { useListParams } from '../../lib/useListParams'
import { FeeTabs } from './FeeTabs'
import { paymentColumns } from './paymentColumns'

const FILTERS = ['search', 'method', 'status', 'from', 'to'] as const
const methodOptions = Object.entries(paymentMethodLabel).map(([value, label]) => ({ value, label }))
const statusOptions = Object.entries(paymentStatusLabel).map(([value, label]) => ({ value, label }))

/** Every payment of the organization. They are recorded and changed on the page of their fee. */
export function PaymentsPage() {
  const home = `${roleHome(useAuth().user!.role)}/fees`
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const receipt = useDownload()

  const filters = {
    search: values.search,
    method: knownValue(values.method, methodOptions),
    status: knownValue(values.status, statusOptions),
    from: knownDate(values.from),
    to: knownDate(values.to),
  }
  const payments = usePayments({ ...filters, page })

  const student: Column<Payment> = {
    key: 'student',
    header: 'Student',
    render: p => (
      <>
        <Link to={`${home}/${p.feeAccountId}`} title={p.studentName} className="font-medium text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset">
          {p.studentName}
        </Link>
        <div className="truncate text-xs text-ink-muted" title={p.batchName}>{p.batchName}</div>
      </>
    ),
  }
  const [number, ...rest] = paymentColumns(p => void receipt.run(() => downloadReceipt(p))).map(c => (c.key === 'status' ? { ...c, width: 150 } : c))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Fees & payments" subtitle={payments.data && countLabel(payments.data.totalElements, 'payment', 'payments')} />
      <FeeTabs />
      <Card>
        <div className="mb-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_150px_140px_150px_150px]">
          <SearchBox label="Search payments" placeholder="Student or receipt number" value={values.search} onChange={v => set('search', v)} />
          <Select label="Method" hideLabel placeholder="Any method" options={methodOptions} value={filters.method} onChange={e => set('method', e.target.value)} />
          <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={filters.status} onChange={e => set('status', e.target.value)} />
          <Input label="From" type="date" max={filters.to || undefined} value={filters.from} onChange={e => set('from', e.target.value)} />
          <Input label="To" type="date" min={filters.from || undefined} value={filters.to} onChange={e => set('to', e.target.value)} />
        </div>
        {receipt.error && <p role="alert" className="mb-4 text-sm text-danger">{receipt.error}</p>}
        <PagedList
          query={payments}
          columns={[number, student, ...rest]}
          getRowKey={p => p.id}
          minWidth={880}
          page={page}
          setPage={setPage}
          plural="payments"
          filtered={Object.values(filters).some(Boolean)}
          onClearFilters={clear}
        />
      </Card>
    </div>
  )
}
