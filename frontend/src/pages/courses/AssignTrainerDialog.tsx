import { useState } from 'react'
import { assignTrainer } from '../../api/batches'
import { useTrainerPerformance } from '../../api/performance'
import type { Batch } from '../../api/types'
import { AssignDialog } from '../../components/AssignDialog'
import { countLabel, localIsoDate } from '../../lib/format'

export function AssignTrainerDialog({ batch, onClose }: { batch: Batch; onClose: () => void }) {
  const [today] = useState(() => localIsoDate(new Date()))
  const trainers = useTrainerPerformance({ from: today, to: today })

  return (
    <AssignDialog
      title={`Assign ${batch.name}`}
      description={batch.trainerName ? `With ${batch.trainerName} now.` : undefined}
      label="Trainer"
      people={trainers.data
        ?.filter(t => t.active && t.trainerId !== batch.trainerId)
        .map(t => ({ id: t.trainerId, name: t.name, load: countLabel(t.activeBatches, 'active batch', 'active batches') }))}
      failed={trainers.isError}
      canClear={batch.trainerId !== null}
      onAssign={async person => {
        await assignTrainer(batch.id, person?.id ?? null)
        return person ? `Assigned ${batch.name} to ${person.name}` : `${batch.name} has no trainer now`
      }}
      onClose={onClose}
    />
  )
}
