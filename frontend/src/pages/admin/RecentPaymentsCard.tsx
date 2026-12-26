import { usePaymentsTodayCount, useRecentPayments } from '../../api/dashboard'
import type { Payment, PaymentMethod } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { Badge, Card, EmptyState, Table, type Column } from '../../components/ui'
import { formatInr } from '../../lib/format'
import { CardError } from './CardError'
import { CardLink } from './CardLink'

const methodLabel: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  ONLINE: 'Online',
  OTHER: 'Other',
}

const columns: Column<Payment>[] = [
  { key: 'receipt', header: 'Receipt', render: p => p.receiptNumber, mono: true, width: 152 },
  { key: 'student', header: 'Student', render: p => p.studentName },
  { key: 'amount', header: 'Amount', render: p => formatInr(p.amount), align: 'right', width: 88 },
  { key: 'method', header: 'Method', render: p => methodLabel[p.paymentMethod] ?? p.paymentMethod, width: 118 },
  {
    key: 'status',
    header: 'Status',
    width: 122,
    render: p =>
      p.status === 'SUCCESS' ? <Badge status="success">Paid</Badge> : <Badge status="danger">Cancelled</Badge>,
  },
]

export function RecentPaymentsCard({ today }: { today: Date }) {
  const payments = useRecentPayments()
  const todayCount = usePaymentsTodayCount(today).data
  const subtitle =
    todayCount === undefined ? 'Latest payments' : `${todayCount} ${todayCount === 1 ? 'payment' : 'payments'} today`

  return (
    <Card title="Recent payments" subtitle={subtitle} actions={<CardLink to={`${roleHome('ADMIN')}/fees`}>View all</CardLink>}>
      {payments.isError ? (
        <CardError onRetry={() => void payments.refetch()} />
      ) : (
        <Table
          columns={columns}
          rows={payments.data ?? []}
          getRowKey={p => p.id}
          loading={payments.isPending}
          minWidth={600}
          empty={<EmptyState title="No payments yet" />}
        />
      )}
    </Card>
  )
}
