import { useTeachingBatches } from '../../api/batches'
import { withCurrent } from '../../api/query'
import { createClass, dayLabel, updateClass } from '../../api/timetable'
import type { DayOfWeek, TimetableEntry } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { useForm } from '../../lib/useForm'

const dayOptions = Object.entries(dayLabel).map(([value, label]) => ({ value, label }))

/** Adds a weekly class, or edits `entry`. */
export function ClassFormDialog({ entry, onClose }: { entry?: TimetableEntry; onClose: () => void }) {
  const organizationId = useAuth().user!.organizationId!
  const batches = useTeachingBatches()
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const form = useForm({
    initial: {
      batchId: entry ? String(entry.batchId) : '',
      dayOfWeek: entry?.dayOfWeek ?? '',
      startTime: entry?.startTime.slice(0, 5) ?? '',
      endTime: entry?.endTime.slice(0, 5) ?? '',
      room: entry?.room ?? '',
      topic: entry?.topic ?? '',
      notes: entry?.notes ?? '',
    },
    validate: v => ({
      batchId: v.batchId ? undefined : 'Batch is required',
      dayOfWeek: v.dayOfWeek ? undefined : 'Day is required',
      startTime: v.startTime ? undefined : 'Start time is required',
      endTime: !v.endTime ? 'End time is required' : v.endTime <= v.startTime ? 'End time must be after start time' : undefined,
    }),
    send: v => {
      const body = {
        batchId: Number(v.batchId),
        dayOfWeek: v.dayOfWeek as DayOfWeek,
        startTime: v.startTime,
        endTime: v.endTime,
        room: v.room || undefined,
        topic: v.topic || undefined,
        notes: v.notes || undefined,
      }
      return entry ? updateClass(entry.id, body) : createClass({ organizationId, ...body })
    },
    onDone: v => {
      const batchName = batches.options.find(o => o.value === v.batchId)?.label
      toast(entry ? 'Saved changes to the class' : `Added a class for ${batchName}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog title={entry ? 'Edit class' : 'Add class'} description="It repeats every week while the batch is running." busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Select
          label="Batch"
          placeholder={entry ? undefined : 'Choose a batch'}
          options={withCurrent(batches.options, entry?.batchId, entry?.batchName)}
          hint={batches.hint}
          {...form.field('batchId')}
        />
        <Select label="Day" placeholder={entry ? undefined : 'Choose a day'} options={dayOptions} {...form.field('dayOfWeek')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Start time" type="time" {...form.field('startTime')} />
          <Input label="End time" type="time" {...form.field('endTime')} />
          <Input label="Room" maxLength={100} autoComplete="off" {...form.field('room')} />
          <Input label="Topic" maxLength={200} autoComplete="off" {...form.field('topic')} />
        </div>
        <Textarea label="Notes" maxLength={500} hint="Students see these too." {...form.field('notes')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={entry ? 'Save changes' : 'Add class'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
