import { feeStatusLabel } from '../../api/fees'
import type { FeeAccount, FeeStatus } from '../../api/types'
import { Badge, type BadgeStatus } from '../../components/ui'

const badge: Record<FeeStatus, BadgeStatus> = { PENDING: 'neutral', PARTIALLY_PAID: 'warning', PAID: 'success', CANCELLED: 'neutral' }

export function FeeBadge({ fee }: { fee: Pick<FeeAccount, 'status' | 'overdue'> }) {
  return fee.overdue ? <Badge status="danger">Overdue</Badge> : <Badge status={badge[fee.status]}>{feeStatusLabel[fee.status]}</Badge>
}
