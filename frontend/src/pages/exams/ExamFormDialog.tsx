import { useTeachingBatches } from '../../api/batches'
import type { Schemas } from '../../api/contract'
import { createExam, examStatusLabel, updateExam, useExamResults } from '../../api/exams'
import { withCurrent } from '../../api/query'
import type { Exam, ExamStatus } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { maxMarksProblem } from '../../lib/marks'
import { useForm } from '../../lib/useForm'

const statusOptions = Object.entries(examStatusLabel).map(([value, label]) => ({ value, label }))

/** Adds an exam, or edits `exam`. */
export function ExamFormDialog({ exam, onClose }: { exam?: Exam; onClose: () => void }) {
  const organizationId = useAuth().user!.organizationId!
  const batches = useTeachingBatches()
  const results = useExamResults(exam?.id ?? null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  // The backend would keep old percentages after a new maximum, so both stay fixed until it is known that there are no results.
  const hasResults = results.data?.some(r => r.active)
  const locked = exam !== undefined && hasResults !== false
  const lockedHint = hasResults ? 'Fixed, because results have been entered.' : results.isError ? "Fixed, because the results couldn't be checked." : undefined

  const initial = {
    batchId: exam ? String(exam.batchId) : '',
    name: exam?.name ?? '',
    examDate: exam?.examDate ?? '',
    maxMarks: exam ? String(exam.maxMarks) : '100',
    status: exam?.status ?? 'SCHEDULED',
    description: exam?.description ?? '',
  }
  const form = useForm({
    initial,
    validate: v => ({
      batchId: v.batchId ? undefined : 'Batch is required',
      name: v.name ? undefined : 'Exam name is required',
      examDate: v.examDate ? undefined : 'Date is required',
      maxMarks: maxMarksProblem(v.maxMarks),
    }),
    send: async v => {
      if (!exam) {
        return createExam({
          organizationId,
          batchId: Number(v.batchId),
          name: v.name,
          examDate: v.examDate,
          maxMarks: Number(v.maxMarks),
          description: v.description || undefined,
        })
      }
      const { batchId, maxMarks, status, ...texts } = changedFields(initial, v)
      const body: Schemas['ExamUpdateRequest'] = { ...texts }
      if (batchId) body.batchId = Number(batchId)
      if (maxMarks) body.maxMarks = Number(maxMarks)
      if (status) body.status = status as ExamStatus
      if (Object.keys(body).length > 0) return updateExam(exam.id, body)
    },
    onDone: v => {
      toast(exam ? `Saved changes to ${v.name}` : `Added ${v.name}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title={exam ? `Edit ${exam.name}` : 'Add exam'}
      description={exam ? undefined : 'Students of the batch are notified.'}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <Select
          label="Batch"
          placeholder={exam ? undefined : 'Choose a batch'}
          options={withCurrent(batches.options, exam?.batchId, exam?.batchName)}
          disabled={locked}
          hint={lockedHint ?? batches.hint}
          {...form.field('batchId')}
        />
        <Input label="Name" maxLength={200} autoComplete="off" {...form.field('name')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Date" type="date" {...form.field('examDate')} />
          <Input label="Maximum marks" inputMode="decimal" maxLength={9} autoComplete="off" disabled={locked} hint={lockedHint} {...form.field('maxMarks')} />
        </div>
        {exam && <Select label="Status" options={statusOptions} hint="This doesn't change by itself." {...form.field('status')} />}
        <Textarea label="Description" maxLength={1000} {...form.field('description')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={exam ? 'Save changes' : 'Add exam'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
