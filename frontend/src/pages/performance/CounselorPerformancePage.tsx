import { useState } from 'react'
import { useCounselorPerformance, type PerformanceRange } from '../../api/performance'
import type { CounselorPerformance } from '../../api/types'
import { formatMinutes, formatPercent } from '../../lib/format'
import { ActiveTimeDialog } from './ActiveTimeDialog'
import { PerformancePage } from './PerformancePage'
import type { Measure } from './sorting'

const measures: Measure<CounselorPerformance>[] = [
  { key: 'open', label: 'Open now', width: 104, value: c => c.openLeads },
  { key: 'overdue', label: 'Overdue now', width: 122, value: c => c.overdueFollowUps },
  { key: 'received', label: 'Received', width: 104, value: c => c.received },
  { key: 'converted', label: 'Converted', width: 108, value: c => c.converted },
  { key: 'lost', label: 'Lost', width: 80, value: c => c.lost },
  { key: 'conversion', label: 'Conversion', width: 114, value: c => c.conversionRate, format: formatPercent },
  { key: 'active', label: 'Active time', width: 124, value: c => c.activeMinutes, format: formatMinutes },
]

export function CounselorPerformancePage() {
  const [open, setOpen] = useState<{ counselor: CounselorPerformance; range: PerformanceRange } | null>(null)
  return (
    <>
      <PerformancePage
        people="counselors"
        usePeople={useCounselorPerformance}
        getRowKey={c => c.counselorId}
        renderName={(c, range) => (
          <>
            <button
              type="button"
              aria-label={`Active time of ${c.name}`}
              title={c.name}
              onClick={() => setOpen({ counselor: c, range })}
              className="block max-w-full truncate rounded-sm font-medium text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset"
            >
              {c.name}
            </button>
            {!c.active && <div className="text-xs text-ink-muted">Inactive</div>}
          </>
        )}
        measures={measures}
        minWidth={940}
        notes="Conversion is the share of converted leads among those converted or lost. Active time is when a counselor clicks, types or scrolls in Lumiora. Calls and meetings outside Lumiora aren't counted."
      />
      {open && <ActiveTimeDialog counselor={open.counselor} range={open.range} onClose={() => setOpen(null)} />}
    </>
  )
}
