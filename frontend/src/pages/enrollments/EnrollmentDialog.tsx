import { useState } from 'react'
import { cancelEnrollment, setEnrollmentStatus } from '../../api/enrollments'
import type { Enrollment } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Button, ConfirmDialog, Dialog, useToast } from '../../components/ui'

type Change = { label: string; danger: boolean; description: string; run: () => Promise<unknown>; done: string }

/** What can happen to someone who is enrolled: pick a change, then confirm it. */
export function EnrollmentDialog({ enrollment, onClose }: { enrollment: Enrollment; onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const [chosen, setChosen] = useState<Change | null>(null)
  const { id, studentName, batchName } = enrollment

  const leaving = 'The seat becomes free. If nothing has been paid, the fee is cancelled too. A fee with payments is kept.'
  const changes: Change[] = [
    {
      label: 'Mark as completed',
      danger: false,
      description: "Use this when a student has finished the course. It can't be changed back here, and the fee stays as it is.",
      run: () => setEnrollmentStatus(id, 'COMPLETED'),
      done: `${studentName} has completed ${batchName}`,
    },
    {
      label: 'Mark as dropped',
      danger: true,
      description: `Use this when a student stops coming. ${leaving}`,
      run: () => setEnrollmentStatus(id, 'DROPPED'),
      done: `${studentName} has dropped out of ${batchName}`,
    },
    {
      label: 'Cancel enrollment',
      danger: true,
      description: `Use this when a student should not have been enrolled. ${leaving}`,
      run: () => cancelEnrollment(id),
      done: `Cancelled the enrollment of ${studentName}`,
    },
  ]

  if (chosen) {
    return (
      <ConfirmDialog
        title={`${chosen.label}?`}
        description={`${studentName}, ${batchName}. ${chosen.description}`}
        confirmLabel={chosen.label}
        cancelLabel="Go back"
        danger={chosen.danger}
        onConfirm={async () => {
          await chosen.run()
          toast(chosen.done)
          void invalidateAll()
        }}
        onClose={onClose}
      />
    )
  }
  return (
    <Dialog title={studentName} description={`Enrolled in ${batchName}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {changes.map(change => (
          <Button key={change.label} variant="secondary" onClick={() => setChosen(change)}>{change.label}</Button>
        ))}
      </div>
    </Dialog>
  )
}
