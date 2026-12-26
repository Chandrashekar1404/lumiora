import { assignmentStatusLabel, createAssignment, updateAssignment, useSubmissions } from '../../api/assignments'
import { useTeachingBatches } from '../../api/batches'
import type { Schemas } from '../../api/contract'
import { withCurrent } from '../../api/query'
import type { Assignment, AssignmentStatus } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { linkProblem } from '../../lib/link'
import { maxMarksProblem } from '../../lib/marks'
import { useForm } from '../../lib/useForm'

const statusOptions = Object.entries(assignmentStatusLabel).map(([value, label]) => ({ value, label }))

/** Adds an assignment, or edits `assignment`. */
export function AssignmentFormDialog({ assignment, onClose }: { assignment?: Assignment; onClose: () => void }) {
  const organizationId = useAuth().user!.organizationId!
  const batches = useTeachingBatches(!assignment)
  const submissions = useSubmissions(assignment?.id ?? null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  // The backend would accept a maximum below marks already given. Fixed until those are known.
  const marksKnown = !assignment || submissions.data !== undefined
  const highest = Math.max(0, ...(submissions.data ?? []).map(s => s.marksAwarded ?? 0))

  const initial = {
    batchId: assignment ? String(assignment.batchId) : '',
    title: assignment?.title ?? '',
    dueDate: assignment?.dueDate.slice(0, 16) ?? '',
    maxMarks: assignment ? String(assignment.maxMarks) : '100',
    resourceUrl: assignment?.resourceUrl ?? '',
    status: assignment?.status ?? 'OPEN',
    description: assignment?.description ?? '',
  }
  const form = useForm({
    initial,
    validate: v => ({
      batchId: v.batchId ? undefined : 'Batch is required',
      title: v.title ? undefined : 'Title is required',
      dueDate: v.dueDate ? undefined : 'Due date and time are required',
      maxMarks: maxMarksProblem(v.maxMarks) ?? (Number(v.maxMarks) < highest ? `A student already has ${highest} marks` : undefined),
      resourceUrl: v.resourceUrl ? linkProblem(v.resourceUrl) : undefined,
    }),
    send: async v => {
      if (!assignment) {
        return createAssignment({
          organizationId,
          batchId: Number(v.batchId),
          title: v.title,
          dueDate: `${v.dueDate}:00`,
          maxMarks: Number(v.maxMarks),
          resourceUrl: v.resourceUrl || undefined,
          description: v.description || undefined,
        })
      }
      const { title, description, resourceUrl, dueDate, maxMarks, status } = changedFields(initial, v)
      const body: Schemas['AssignmentUpdateRequest'] = {}
      if (title) body.title = title
      if (description !== undefined) body.description = description
      if (resourceUrl !== undefined) body.resourceUrl = resourceUrl
      if (dueDate) body.dueDate = `${dueDate}:00`
      if (maxMarks) body.maxMarks = Number(maxMarks)
      if (status) body.status = status as AssignmentStatus
      if (Object.keys(body).length > 0) return updateAssignment(assignment.id, body)
    },
    onDone: v => {
      toast(assignment ? `Saved changes to ${v.title}` : `Added ${v.title}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title={assignment ? `Edit ${assignment.title}` : 'Add assignment'}
      description={assignment ? undefined : 'Students of the batch are notified.'}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <Select
          label="Batch"
          placeholder={assignment ? undefined : 'Choose a batch'}
          options={withCurrent(batches.options, assignment?.batchId, assignment?.batchName)}
          disabled={assignment !== undefined}
          hint={batches.hint}
          {...form.field('batchId')}
        />
        <Input label="Title" maxLength={200} autoComplete="off" {...form.field('title')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Due" type="datetime-local" {...form.field('dueDate')} />
          <Input label="Maximum marks" inputMode="decimal" maxLength={9} autoComplete="off" disabled={!marksKnown} {...form.field('maxMarks')} />
        </div>
        <Input label="Link" type="url" maxLength={1000} autoComplete="off" hint="For example a task sheet in Google Drive that your students can open." {...form.field('resourceUrl')} />
        <Textarea label="Description" rows={5} maxLength={4000} {...form.field('description')} />
        {assignment && <Select label="Status" options={statusOptions} hint="Students can't submit to a closed assignment." {...form.field('status')} />}
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={assignment ? 'Save changes' : 'Add assignment'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
