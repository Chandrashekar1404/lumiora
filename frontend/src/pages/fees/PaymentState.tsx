import type { Payment } from '../../api/types'
import { Badge } from '../../components/ui'
import { shortDate } from '../../lib/format'

/** A payment's badge; for a cancelled one also when and why. */
export function PaymentState({ payment }: { payment: Payment }) {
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
