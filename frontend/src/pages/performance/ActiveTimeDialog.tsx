import { useActiveDays, type PerformanceRange } from '../../api/performance'
import type { CounselorPerformance } from '../../api/types'
import { ActiveDayList } from '../../components/ActiveDayList'
import { CardError } from '../../components/dashboard/CardError'
import { Dialog, EmptyState } from '../../components/ui'
import { formatMinutes, shortDate } from '../../lib/format'

type ActiveTimeDialogProps = { counselor: CounselorPerformance; range: PerformanceRange; onClose: () => void }

export function ActiveTimeDialog({ counselor, range, onClose }: ActiveTimeDialogProps) {
  const days = useActiveDays(counselor.counselorId, range)
  return (
    <Dialog
      title={`Active time of ${counselor.name}`}
      description={`${shortDate(range.from)} to ${shortDate(range.to)}, ${formatMinutes(counselor.activeMinutes)} in all`}
      onClose={onClose}
    >
      {days.isPending && <div aria-hidden className="h-32 animate-pulse rounded-md bg-canvas" />}
      {days.isError && <CardError onRetry={() => void days.refetch()} />}
      {days.data?.length === 0 && <EmptyState title="No active time in this period" />}
      {days.data && days.data.length > 0 && <ActiveDayList days={days.data} />}
    </Dialog>
  )
}
