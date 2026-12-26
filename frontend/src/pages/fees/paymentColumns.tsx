import type { ReactNode } from 'react'
import { Download } from 'lucide-react'
import { paymentMethodLabel } from '../../api/payments'
import type { Payment } from '../../api/types'
import { IconButton } from '../../components/IconButton'
import { StackedCell } from '../../components/StackedCell'
import type { Column } from '../../components/ui'
import { formatMoney, shortDate } from '../../lib/format'
import { PaymentState } from './PaymentState'

/** The columns every list of payments shares. `actions` come after the receipt download. */
export function paymentColumns(onReceipt: (payment: Payment) => void, actions?: (payment: Payment) => ReactNode): Column<Payment>[] {
  return [
    {
      key: 'receipt',
      header: 'Receipt',
      width: 160,
      render: p => (
        <>
          <div className="font-mono text-[13px]">{p.receiptNumber}</div>
          <div className="text-xs text-ink-muted">{shortDate(p.paymentDate)}</div>
        </>
      ),
    },
    { key: 'amount', header: 'Amount', width: 116, align: 'right', render: p => formatMoney(p.amount) },
    { key: 'method', header: 'Method', width: 150, render: p => <StackedCell main={paymentMethodLabel[p.paymentMethod]} sub={p.referenceNumber ?? ''} /> },
    { key: 'status', header: 'Status', render: p => <PaymentState payment={p} /> },
    {
      key: 'actions',
      header: actions ? 'Actions' : 'Download',
      width: actions ? 124 : 96,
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
