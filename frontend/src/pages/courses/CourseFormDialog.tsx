import { createCourse, updateCourse } from '../../api/courses'
import type { Course } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Dialog, DialogFooter, Input, Textarea, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { amountProblem } from '../../lib/money'
import { useForm } from '../../lib/useForm'

/** Adds a course, or edits `course`. */
export function CourseFormDialog({ course, onClose }: { course?: Course; onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const initial = {
    name: course?.name ?? '',
    code: course?.code ?? '',
    fee: course?.fee?.toString() ?? '',
    duration: course?.duration ?? '',
    description: course?.description ?? '',
  }
  const form = useForm({
    initial,
    validate: v => ({
      name: v.name ? undefined : 'Course name is required',
      code: v.code ? undefined : 'Course code is required',
      fee: amountProblem(v.fee),
    }),
    send: async v => {
      // The backend stores codes in capitals.
      const values = { ...v, code: v.code.toUpperCase() }
      if (!course) {
        return createCourse({
          name: values.name,
          code: values.code,
          fee: Number(values.fee),
          duration: values.duration || undefined,
          description: values.description || undefined,
        })
      }
      const { fee, ...changes } = changedFields(initial, values)
      const body = fee === undefined ? changes : { ...changes, fee: Number(fee) }
      if (Object.keys(body).length > 0) return updateCourse(course.id, body)
    },
    onDone: v => {
      toast(course ? `Saved changes to ${v.name}` : `Added ${v.name}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog title={course ? `Edit ${course.name}` : 'Add course'} busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Input label="Name" maxLength={150} autoComplete="off" {...form.field('name')} />
        <Input label="Code" maxLength={50} autoComplete="off" className="font-mono uppercase" {...form.field('code')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Fee" inputMode="decimal" maxLength={13} autoComplete="off" hint="In rupees. 0 for a free course." {...form.field('fee')} />
          <Input label="Duration" maxLength={100} autoComplete="off" placeholder="6 months" {...form.field('duration')} />
        </div>
        <Textarea label="Description" maxLength={500} {...form.field('description')} />
        {course && <p className="text-sm text-ink-muted">A new fee applies to students enrolled from now on.</p>}
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={course ? 'Save changes' : 'Add course'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
