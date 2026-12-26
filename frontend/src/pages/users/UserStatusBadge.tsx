import type { User } from '../../api/types'
import { Badge } from '../../components/ui'

export function UserStatusBadge({ user }: { user: User }) {
  if (user.status === 'INACTIVE') return <Badge>Inactive</Badge>
  if (user.status === 'LOCKED' || user.locked) return <Badge status="danger">Locked</Badge>
  return <Badge status="success">Active</Badge>
}
