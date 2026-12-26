import { useState } from 'react'
import { batchStatusLabel, createBatch, updateBatch } from '../../api/batches'
import type { Schemas } from '../../api/contract'
import { useCourseOptions } from '../../api/courses'
import { useTrainerOptions } from '../../api/people'
import { withCurrent } from '../../api/query'
import type { Batch, BatchStatus } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { localIsoDate } from '../../lib/format'
import { useForm } from '../../lib/useForm'

const statusOptions = Object.entries(batchStatusLabel).map(([value, label]) => ({ value, label }))

/** Adds a batch, or edits `batch`. */
export function BatchFormDialog({ batch, onClose }: { batch?: Batch; onClose: () => void }) {
  const courses = useCourseOptions()
  const trainers = useTrainerOptions()
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const [today] = useState(() => localIsoDate(new Date()))

  const initial = {
    name: batch?.name ?? '',
    code: batch?.code ?? '',
    courseId: batch ? String(batch.courseId) : '',
    trainerId: batch?.trainerId ? String(batch.trainerId) : '',
    startDate: batch?.startDate ?? '',
    endDate: batch?.endDate ?? '',
    // The backend replies with seconds, which a time field would show.
    startTime: batch?.startTime.slice(0, 5) ?? '',
    endTime: batch?.endTime.slice(0, 5) ?? '',
    capacity: batch ? String(batch.capacity) : '',
    schedule: batch?.schedule ?? '',
    status: batch?.status ?? 'UPCOMING',
    description: batch?.description ?? '',
  }

  const form = useForm({
    initial,
    validate: v => ({
      name: v.name ? undefined : 'Batch name is required',
      code: v.code ? undefined : 'Batch code is required',
      courseId: v.courseId ? undefined : 'Course is required',
      startDate: !v.startDate ? 'Start date is required' : !batch && v.startDate < today ? 'Start date cannot be in the past' : undefined,
      endDate: !v.endDate ? 'End date is required' : v.endDate < v.startDate ? 'End date cannot be before start date' : undefined,
      startTime: v.startTime ? undefined : 'Start time is required',
      endTime: !v.endTime ? 'End time is required' : v.endTime <= v.startTime ? 'End time must be after start time' : undefined,
      capacity: /^[1-9]\d{0,5}$/.test(v.capacity) ? undefined : 'Enter a whole number from 1',
    }),
    send: async v => {
      if (!batch) {
        return createBatch({
          name: v.name,
          code: v.code.toUpperCase(),
          courseId: Number(v.courseId),
          trainerId: v.trainerId ? Number(v.trainerId) : undefined,
          startDate: v.startDate,
          endDate: v.endDate,
          startTime: v.startTime,
          endTime: v.endTime,
          capacity: Number(v.capacity),
          schedule: v.schedule || undefined,
          description: v.description || undefined,
        })
      }
      const { courseId, trainerId, capacity, status, ...texts } = changedFields(initial, v)
      const body: Schemas['BatchUpdateRequest'] = { ...texts }
      if (courseId) body.courseId = Number(courseId)
      if (trainerId) body.trainerId = Number(trainerId)
      if (trainerId === '') body.clearTrainer = true
      if (capacity) body.capacity = Number(capacity)
      if (status) body.status = status as BatchStatus
      if (Object.keys(body).length > 0) return updateBatch(batch.id, body)
    },
    onDone: v => {
      toast(batch ? `Saved changes to ${v.name}` : `Added ${v.name}`)
      void invalidateAll()
      onClose()
    },
  })
  const hasStudents = Boolean(batch && batch.enrolledCount > 0)

  return (
    <Dialog title={batch ? `Edit ${batch.name}` : 'Add batch'} busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Input label="Name" maxLength={150} autoComplete="off" {...form.field('name')} />
        <Input label="Code" maxLength={50} autoComplete="off" className="font-mono uppercase" disabled={Boolean(batch)} hint={batch && "A batch's code can't be changed."} {...form.field('code')} />
        <Select
          label="Course"
          placeholder={batch ? undefined : 'Choose a course'}
          options={withCurrent(courses.options, batch?.courseId, batch?.courseName)}
          disabled={hasStudents}
          hint={hasStudents ? 'Fixed, because its students were charged for this course.' : courses.hint}
          {...form.field('courseId')}
        />
        <Select label="Trainer" placeholder="Not assigned" options={withCurrent(trainers.options, batch?.trainerId, batch?.trainerName)} hint={trainers.hint} {...form.field('trainerId')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Start date" type="date" min={batch ? undefined : today} {...form.field('startDate')} />
          <Input label="End date" type="date" min={form.values.startDate || undefined} {...form.field('endDate')} />
          <Input label="Start time" type="time" {...form.field('startTime')} />
          <Input label="End time" type="time" {...form.field('endTime')} />
          <Input label="Seats" inputMode="numeric" maxLength={6} autoComplete="off" {...form.field('capacity')} />
          <Input label="Days" maxLength={100} autoComplete="off" placeholder="Mon, Wed, Fri" {...form.field('schedule')} />
        </div>
        {batch && <Select label="Status" options={statusOptions} hint="Set this to Ongoing when classes start. It doesn't change by itself." {...form.field('status')} />}
        <Textarea label="Description" maxLength={500} {...form.field('description')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={batch ? 'Save changes' : 'Add batch'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
