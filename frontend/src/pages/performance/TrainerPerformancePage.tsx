import { useTrainerPerformance } from '../../api/performance'
import type { TrainerPerformance } from '../../api/types'
import { formatPercent } from '../../lib/format'
import { PerformancePage } from './PerformancePage'
import type { Measure } from './sorting'

const measures: Measure<TrainerPerformance>[] = [
  { key: 'batches', label: 'Batches now', width: 122, value: t => t.activeBatches },
  { key: 'students', label: 'Students now', width: 126, value: t => t.students },
  { key: 'grade', label: 'To grade now', width: 126, value: t => t.submissionsToGrade },
  { key: 'classes', label: 'Classes recorded', width: 142, value: t => t.classesRecorded },
  { key: 'attendance', label: 'Attendance', width: 114, value: t => t.attendancePercentage, format: formatPercent },
  { key: 'results', label: 'Exam average', width: 126, value: t => t.averageResult, format: formatPercent },
]

export function TrainerPerformancePage() {
  return (
    <PerformancePage
      people="trainers"
      usePeople={useTrainerPerformance}
      getRowKey={t => t.trainerId}
      renderName={t => (
        <>
          <div className="truncate" title={t.name}>{t.name}</div>
          {!t.active && <div className="text-xs text-ink-muted">Inactive</div>}
        </>
      )}
      measures={measures}
      minWidth={940}
      notes="Classes count for whoever recorded the attendance. Attendance and exam averages are those of a trainer's present batches, whoever taught them before."
    />
  )
}
