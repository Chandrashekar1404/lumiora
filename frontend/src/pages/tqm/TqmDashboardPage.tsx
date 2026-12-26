import { useState } from 'react'
import { useBatches } from '../../api/batches'
import { useTrainerPerformance } from '../../api/performance'
import type { TrainerPerformance } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { KpiGrid } from '../../components/dashboard/KpiGrid'
import { TileLink } from '../../components/dashboard/TileLink'
import { TodaysClassesCard } from '../../components/dashboard/TodaysClassesCard'
import { PageHeader } from '../../components/PageHeader'
import { dashboardSubtitle } from '../../lib/format'
import { monthToDate } from '../../lib/periods'
import { TrainersCard } from './TrainersCard'

const home = roleHome('TRAINER_QUALITY_MANAGER')
const freeBatches = { search: '', courseId: '', trainerId: '', unassigned: 'true', status: '', page: 0 }

export function TqmDashboardPage() {
  const [now] = useState(() => new Date())
  const free = useBatches(freeBatches)
  const trainers = useTrainerPerformance(monthToDate(now))
  const total = (figure: (trainer: TrainerPerformance) => number) => trainers.data?.reduce((sum, t) => sum + figure(t), 0)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now)} />
      <KpiGrid
        tiles={[
          {
            label: 'Batches without a trainer',
            pending: free.isPending,
            value: free.data && <TileLink to={`${home}/courses/batches?trainerId=none`}>{free.data.totalElements}</TileLink>,
          },
          { label: 'Batches being taught', pending: trainers.isPending, value: total(t => t.activeBatches) },
          { label: 'Classes recorded this month', pending: trainers.isPending, value: total(t => t.classesRecorded) },
          { label: 'Submissions to grade', pending: trainers.isPending, value: total(t => t.submissionsToGrade) },
        ]}
        onRetry={free.isError ? () => void free.refetch() : undefined}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <TrainersCard query={trainers} to={`${home}/performance`} />
        <TodaysClassesCard now={now} to={`${home}/timetable`} />
      </div>
    </div>
  )
}
