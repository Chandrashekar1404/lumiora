import { useStudentFees } from '../../api/fees'
import { downloadReceipt, useStudentPayments } from '../../api/payments'
import type { FeeAccount } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { StackedCell } from '../../components/StackedCell'
import { Card, type Column } from '../../components/ui'
import { formatMoney, shortDate } from '../../lib/format'
import { useDownload } from '../../lib/useDownload'
import { FeeBadge } from './FeeBadge'
import { paymentColumns } from './paymentColumns'

const columns: Column<FeeAccount>[] = [
  { key: 'batch', header: 'Batch', render: f => <StackedCell main={f.batchName} sub={f.courseName ?? ''} /> },
  { key: 'payable', header: 'Fee', width: 112, align: 'right', render: f => formatMoney(f.payableAmount) },
  { key: 'paid', header: 'Paid', width: 112, align: 'right', render: f => formatMoney(f.amountPaid) },
  { key: 'balance', header: 'Balance', width: 112, align: 'right', render: f => (f.active ? formatMoney(f.balanceAmount) : '—') },
  { key: 'due', header: 'Due', width: 112, render: f => (f.dueDate ? shortDate(f.dueDate) : '—') },
  { key: 'status', header: 'Status', width: 116, render: f => <FeeBadge fee={f} /> },
]

/** Earliest due date first, cancelled fees last. */
const byUrgency = (a: FeeAccount, b: FeeAccount) =>
  Number(b.active) - Number(a.active) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')

/** A student's own fees and payments. Paying happens at the institute. */
export function MyFeesPage() {
  const studentId = useAuth().user!.id
  const fees = useStudentFees(studentId)
  const payments = useStudentPayments(studentId)
  const receipt = useDownload()

  const rows = [...(fees.data ?? [])].sort(byUrgency)
  const unpaid = rows.filter(f => f.active && f.balanceAmount > 0)
  const nextDue = unpaid.find(f => f.dueDate)?.dueDate

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Fees" subtitle="Pay at your institute's office. Your receipts are below." />
      <KpiGrid
        tiles={[
          { label: 'To pay', pending: fees.isPending, value: fees.data && formatMoney(unpaid.reduce((sum, f) => sum + f.balanceAmount, 0)) },
          { label: 'Next due date', pending: fees.isPending, value: nextDue ? shortDate(nextDue) : undefined },
        ]}
      />
      <Card title="Fees">
        <LoadedList query={fees} rows={rows} columns={columns} getRowKey={f => f.id} minWidth={780} plural="fees" />
      </Card>
      <Card title="Payments">
        {receipt.error && <p role="alert" className="mb-4 text-sm text-danger">{receipt.error}</p>}
        <LoadedList query={payments} rows={payments.data ?? []} columns={paymentColumns(p => void receipt.run(() => downloadReceipt(p)))} getRowKey={p => p.id} minWidth={800} plural="payments" />
      </Card>
    </div>
  )
}
