import type { ReactNode } from 'react'
import { Download } from 'lucide-react'
import { paymentMethodLabel } from '../../api/payments'
import type { Payment } from '../../api/types'
import { IconButton } from '../../components/IconButton'
import { StackedCell } from '../../components/StackedCell'
import { Badge, type Column } from '../../components/ui'
import { formatMoney, shortDate } from '../../lib/format'

/** The columns every list of payments shares. `actions` come after the receipt download. */
export function paymentColumns(onReceipt: (payment: Payment) => void, actions?: (payment: Payment) => ReactNode): Column<Payment>[] {
  return [
    { key: 'receipt', header: 'Receipt', width: 156, mono: true, render: p => p.receiptNumber },
    { key: 'date', header: 'Date', width: 116, render: p => shortDate(p.paymentDate) },
    { key: 'amount', header: 'Amount', width: 116, align: 'right', render: p => formatMoney(p.amount) },
    { key: 'method', header: 'Method', width: 150, render: p => <StackedCell main={paymentMethodLabel[p.paymentMethod]} sub={p.referenceNumber ?? ''} /> },
    { key: 'status', header: 'Status', render: p => <PaymentState payment={p} /> },
    {
      key: 'actions',
      header: actions ? 'Actions' : 'Receipt',
      width: actions ? 124 : 84,
      align: 'right',
      render: p => (
        <>
          <IconButton label={`Download receipt ${p.receiptNumber}`} icon={Download} onClick={() => onReceipt(p)} />
          {actions?.(p)}
        </>
      ),
    },
  ]
}

function PaymentState({ payment }: { payment: Payment }) {
  if (payment.status === 'SUCCESS') return <Badge status="success">Paid</Badge>
  const when = payment.cancelledAt && shortDate(payment.cancelledAt.slice(0, 10))
  const why = [when, payment.cancellationReason].filter(Boolean).join(': ')
  return (
    <>
      <Badge status="danger">Cancelled</Badge>
      {why && <div className="mt-1 text-xs wrap-break-word whitespace-normal text-ink-muted">{why}</div>}
    </>
  )
}
