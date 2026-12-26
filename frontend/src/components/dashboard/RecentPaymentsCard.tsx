import { usePaymentsTodayCount, useRecentPayments } from '../../api/dashboard'
import { paymentMethodLabel } from '../../api/payments'
import type { Payment } from '../../api/types'
import { Badge, Card, EmptyState, Table, type Column } from '../ui'
import { countLabel, formatMoney } from '../../lib/format'
import { CardError } from './CardError'
import { CardLink } from './CardLink'

const columns: Column<Payment>[] = [
  {
    key: 'receipt',
    header: 'Receipt',
    width: 152,
    render: p => (
      <>
        <div className="truncate font-mono text-[13px]" title={p.receiptNumber}>{p.receiptNumber}</div>
        <div className="truncate text-xs text-ink-muted">{paymentMethodLabel[p.paymentMethod]}</div>
      </>
    ),
  },
  { key: 'student', header: 'Student', render: p => p.studentName },
  { key: 'amount', header: 'Amount', render: p => formatMoney(p.amount), align: 'right', width: 124 },
  {
    key: 'status',
    header: 'Status',
    width: 122,
    render: p =>
      p.status === 'SUCCESS' ? <Badge status="success">Paid</Badge> : <Badge status="danger">Cancelled</Badge>,
  },
]

export function RecentPaymentsCard({ today, to }: { today: Date; to: string }) {
  const payments = useRecentPayments()
  const todayCount = usePaymentsTodayCount(today).data
  const subtitle = todayCount === undefined ? 'Latest payments' : `${countLabel(todayCount, 'payment', 'payments')} today`

  return (
    <Card title="Recent payments" subtitle={subtitle} actions={<CardLink to={to}>View all</CardLink>}>
      {payments.isError ? (
        <CardError onRetry={() => void payments.refetch()} />
      ) : (
        <Table
          columns={columns}
          rows={payments.data ?? []}
          getRowKey={p => p.id}
          loading={payments.isPending}
          minWidth={540}
          empty={<EmptyState title="No payments yet" />}
        />
      )}
    </Card>
  )
}
