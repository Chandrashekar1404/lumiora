import type { AttendanceStatus } from '../../api/types'
import type { BadgeStatus } from '../../components/ui'

export const attendanceBadge: Record<AttendanceStatus, BadgeStatus> = { PRESENT: 'success', ABSENT: 'danger', LATE: 'warning', HALF_DAY: 'warning' }
