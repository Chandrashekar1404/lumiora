import { Ban, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { cancelFee, useFee } from '../../api/fees'
import { downloadReceipt, useFeePayments } from '../../api/payments'
import type { FeeAccount, Payment } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { CardError } from '../../components/dashboard/CardError'
import { CardLink } from '../../components/dashboard/CardLink'
import { IconButton } from '../../components/IconButton'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { Button, Card, ConfirmDialog, useToast } from '../../components/ui'
import { knownId } from '../../lib/activeFilter'
import { formatMoney, shortDate } from '../../lib/format'
import { useDownload } from '../../lib/useDownload'
import { NotFoundPage } from '../NotFoundPage'
import { CancelPaymentDialog } from './CancelPaymentDialog'
import { EditPaymentDialog } from './EditPaymentDialog'
import { FeeBadge } from './FeeBadge'
import { FeeFormDialog } from './FeeFormDialog'
import { paymentColumns } from './paymentColumns'
import { PaymentDialog } from './PaymentDialog'

/** One fee: what is owed, what was paid, and what can be done about it. */
export function FeePage() {
  const id = knownId(useParams().feeId ?? '')
  const fee = useFee(id)

  if (id === '' || fee.data === null) return <NotFoundPage inline />
  if (fee.data) return <FeeDetails fee={fee.data} />
  return <Card>{fee.isError ? <CardError onRetry={() => void fee.refetch()} /> : <div aria-hidden className="h-64 animate-pulse rounded-md bg-canvas" />}</Card>
}

function FeeDetails({ fee }: { fee: FeeAccount }) {
  const home = `${roleHome(useAuth().user!.role)}/fees`
  const [open, setOpen] = useState<'form' | 'cancel' | 'pay' | { dialog: 'edit' | 'undo'; payment: Payment } | null>(null)
  const close = () => setOpen(null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const payments = useFeePayments(fee.id)
  const receipt = useDownload()
  const cancelled = fee.status === 'CANCELLED'

  const columns = paymentColumns(
    p => void receipt.run(() => downloadReceipt(p)),
    p =>
      p.status === 'SUCCESS' && (
        <>
          <IconButton label={`Edit payment ${p.receiptNumber}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', payment: p })} />
          {!p.gatewayPaymentId && <IconButton label={`Cancel payment ${p.receiptNumber}`} icon={Ban} onClick={() => setOpen({ dialog: 'undo', payment: p })} />}
        </>
      ),
  )

  const rows = [
    ['Total', formatMoney(fee.totalAmount)],
    ['Discount', formatMoney(fee.discountAmount)],
    ['After discount', formatMoney(fee.payableAmount)],
    ['Paid', formatMoney(fee.amountPaid)],
    ['Balance', cancelled ? '—' : formatMoney(fee.balanceAmount)],
    ['Due date', fee.dueDate ? shortDate(fee.dueDate) : '—'],
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={fee.studentName} subtitle={[fee.studentEmail, fee.batchName, fee.courseName].filter(Boolean).join(' · ')} actions={<CardLink to={home}>All fees</CardLink>} />
      <Card title="Fee" actions={<FeeBadge fee={fee} />}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {rows.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className="mt-1 text-base wrap-anywhere tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          {cancelled ? (
            <Button variant="secondary" onClick={() => setOpen('form')}>Charge again</Button>
          ) : (
            <>
              {fee.balanceAmount > 0 && <Button onClick={() => setOpen('pay')}>Record payment</Button>}
              <Button variant="secondary" onClick={() => setOpen('form')}>Edit fee</Button>
              {fee.amountPaid === 0 && <Button variant="secondary" onClick={() => setOpen('cancel')}>Cancel fee</Button>}
            </>
          )}
        </div>
      </Card>

      <Card title="Payments">
        {receipt.error && <p role="alert" className="mb-4 text-sm text-danger">{receipt.error}</p>}
        <LoadedList query={payments} rows={payments.data ?? []} columns={columns} getRowKey={p => p.id} minWidth={760} plural="payments" />
      </Card>

      {open === 'pay' && <PaymentDialog fee={fee} onClose={close} />}
      {typeof open === 'object' && open?.dialog === 'edit' && <EditPaymentDialog payment={open.payment} onClose={close} />}
      {typeof open === 'object' && open?.dialog === 'undo' && <CancelPaymentDialog payment={open.payment} onClose={close} />}
      {open === 'form' && <FeeFormDialog fee={fee} onClose={close} />}
      {open === 'cancel' && (
        <ConfirmDialog
          title="Cancel this fee?"
          description={`${fee.studentName} no longer owes ${formatMoney(fee.balanceAmount)} for ${fee.batchName}. You can charge it again later.`}
          confirmLabel="Cancel fee"
          cancelLabel="Go back"
          danger
          onConfirm={async () => {
            await cancelFee(fee.id)
            toast(`Cancelled the fee of ${fee.studentName}`)
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
