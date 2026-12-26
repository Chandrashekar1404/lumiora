import { Pencil, Plus, Trash2, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { dayLabel, isBatchOver, removeClass, updateClass, useTimetable, weekdayOf } from '../../api/timetable'
import type { DayOfWeek, TimetableEntry } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { IconButton } from '../../components/IconButton'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, ConfirmDialog, Select, Table, useToast, type Column } from '../../components/ui'
import { knownValue } from '../../lib/activeFilter'
import { localIsoDate, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { ClassFormDialog } from './ClassFormDialog'

const FILTERS = ['batchId', 'show'] as const
const showOptions = [{ value: 'REMOVED', label: 'Removed classes' }]
const days = Object.keys(dayLabel) as DayOfWeek[]

const nameOf = (c: TimetableEntry) => `${c.batchName}, ${dayLabel[c.dayOfWeek]} ${c.startTime.slice(0, 5)}`

/** The batches that have classes, by name, for the filter. */
function batchesIn(classes: TimetableEntry[]) {
  const names = new Map(classes.map(c => [String(c.batchId), c.batchName]))
  return [...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label))
}

type Open = { dialog: 'add' } | { dialog: 'edit' | 'remove' | 'restore'; entry: TimetableEntry }

/** The weekly timetable: all classes for an admin, their own for a trainer or student. */
export function TimetablePage() {
  const role = useAuth().user!.role
  const canManage = role === 'ADMIN'
  const [now] = useState(() => new Date())
  const today = localIsoDate(now)
  const { values, set, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<Open | null>(null)
  const close = () => setOpen(null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const query = useTimetable()
  const all = (query.data ?? []).filter(c => !isBatchOver(c))
  const batchOptions = batchesIn(all)
  const batchId = canManage ? knownValue(values.batchId, batchOptions) : ''
  const removed = canManage && values.show === 'REMOVED'
  const classes = all
    .filter(c => c.active !== removed && (!batchId || String(c.batchId) === batchId))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))

  const columns: Column<TimetableEntry>[] = [
    { key: 'time', header: 'Time', width: 132, render: c => `${c.startTime.slice(0, 5)} to ${c.endTime.slice(0, 5)}` },
    {
      key: 'batch',
      header: 'Batch',
      render: c => (
        <StackedCell main={c.batchName} sub={[c.courseName, c.batchStartDate > today && `starts ${shortDate(c.batchStartDate)}`].filter(Boolean).join(' · ')} />
      ),
    },
    {
      key: 'topic',
      header: 'Topic',
      render: c => (
        <>
          <div className="truncate" title={c.topic ?? undefined}>{c.topic ?? '—'}</div>
          {/* In full: there is no other place to read it. */}
          {c.notes && <div className="text-xs wrap-break-word whitespace-normal text-ink-muted">{c.notes}</div>}
        </>
      ),
    },
    { key: 'room', header: 'Room', width: 120, render: c => c.room ?? '—' },
  ]
  if (role !== 'TRAINER') columns.push({ key: 'trainer', header: 'Trainer', width: 140, render: c => c.trainerName ?? 'Not assigned' })
  if (canManage) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      render: c =>
        c.active ? (
          <>
            <IconButton label={`Edit ${nameOf(c)}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', entry: c })} />
            <IconButton label={`Remove ${nameOf(c)}`} icon={Trash2} onClick={() => setOpen({ dialog: 'remove', entry: c })} />
          </>
        ) : (
          <IconButton label={`Restore ${nameOf(c)}`} icon={Undo2} onClick={() => setOpen({ dialog: 'restore', entry: c })} />
        ),
    })
  }
  const minWidth = canManage ? 800 : role === 'STUDENT' ? 700 : 580

  function restore({ id, batchId, dayOfWeek, startTime, endTime, room, topic, notes }: TimetableEntry) {
    return updateClass(id, {
      batchId, dayOfWeek, startTime: startTime.slice(0, 5), endTime: endTime.slice(0, 5),
      room: room ?? undefined, topic: topic ?? undefined, notes: notes ?? undefined, active: true,
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Timetable"
        subtitle={removed ? 'Removed classes' : 'Classes repeat every week while their batch is running'}
        actions={canManage && <Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add class</Button>}
      />
      {canManage && (
        <div className="grid gap-3 sm:grid-cols-[240px_200px]">
          <Select label="Batch" hideLabel placeholder="All batches" options={batchOptions} value={batchId} onChange={e => set('batchId', e.target.value)} />
          <Select label="Show" hideLabel placeholder="Current classes" options={showOptions} value={removed ? 'REMOVED' : ''} onChange={e => set('show', e.target.value)} />
        </div>
      )}
      {classes.length === 0 ? (
        <Card>
          <LoadedList
            query={query}
            rows={classes}
            columns={columns}
            getRowKey={c => c.id}
            minWidth={minWidth}
            plural="classes"
            filtered={Boolean(batchId || removed)}
            onClearFilters={clear}
          />
        </Card>
      ) : (
        days.map(day => {
          const rows = classes.filter(c => c.dayOfWeek === day)
          if (rows.length === 0) return null
          return (
            <Card key={day} title={dayLabel[day]} actions={day === weekdayOf(now) && <Badge status="accent">Today</Badge>}>
              <Table columns={columns} rows={rows} getRowKey={c => c.id} minWidth={minWidth} />
            </Card>
          )
        })
      )}

      {open?.dialog === 'add' && <ClassFormDialog onClose={close} />}
      {open?.dialog === 'edit' && <ClassFormDialog entry={open.entry} onClose={close} />}
      {open?.dialog === 'remove' && (
        <ConfirmDialog
          title="Remove this class?"
          description={`${nameOf(open.entry)}. Students and the trainer no longer see it. You can restore it under Removed.`}
          confirmLabel="Remove"
          danger
          onConfirm={async () => {
            await removeClass(open.entry.id)
            toast('Removed the class')
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
      {open?.dialog === 'restore' && (
        <ConfirmDialog
          title="Restore this class?"
          description={`${nameOf(open.entry)}. Students and the trainer see it again.`}
          confirmLabel="Restore"
          onConfirm={async () => {
            await restore(open.entry)
            toast('Restored the class')
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
