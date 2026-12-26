import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { assignmentStatusLabel, removeAssignment, useAssignments } from '../../api/assignments'
import type { Assignment } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { roleHome } from '../../auth/roles'
import { IconButton } from '../../components/IconButton'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, ConfirmDialog, Select, useToast, type Column } from '../../components/ui'
import { knownValue } from '../../lib/activeFilter'
import { batchesIn } from '../../lib/batchesIn'
import { countLabel, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { AssignmentFormDialog } from './AssignmentFormDialog'

const FILTERS = ['batchId', 'status'] as const
const statusOptions = Object.entries(assignmentStatusLabel).map(([value, label]) => ({ value, label }))
const home = `${roleHome('TRAINER')}/assignments`

/** A trainer's assignments, for all of their batches. */
export function AssignmentsPage() {
  const { values, set, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<{ dialog: 'add' } | { dialog: 'edit' | 'remove'; assignment: Assignment } | null>(null)
  const close = () => setOpen(null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const query = useAssignments()
  const all = query.data ?? []
  const batchOptions = batchesIn(all)
  const batchId = knownValue(values.batchId, batchOptions)
  const status = knownValue(values.status, statusOptions)
  const rows = all.filter(a => (!batchId || String(a.batchId) === batchId) && (!status || a.status === status))

  const columns: Column<Assignment>[] = [
    {
      key: 'title',
      header: 'Assignment',
      render: a => (
        <>
          <Link to={`${home}/${a.id}`} title={a.title} className="font-medium text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset">
            {a.title}
          </Link>
          <div className="truncate text-xs text-ink-muted" title={a.batchName}>{a.batchName}</div>
        </>
      ),
    },
    { key: 'due', header: 'Due', width: 124, render: a => <StackedCell main={shortDate(a.dueDate)} sub={a.dueDate.slice(11, 16)} /> },
    { key: 'max', header: 'Maximum marks', width: 132, align: 'right', render: a => a.maxMarks },
    { key: 'status', header: 'Status', width: 104, render: a => <Badge status={a.status === 'OPEN' ? 'success' : 'neutral'}>{assignmentStatusLabel[a.status]}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      render: a => (
        <>
          <IconButton label={`Edit ${a.title}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', assignment: a })} />
          <IconButton label={`Remove ${a.title}`} icon={Trash2} onClick={() => setOpen({ dialog: 'remove', assignment: a })} />
        </>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Assignments"
        subtitle={query.data && countLabel(all.length, 'assignment', 'assignments')}
        actions={<Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add assignment</Button>}
      />
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-[240px_160px]">
          <Select label="Batch" hideLabel placeholder="All batches" options={batchOptions} value={batchId} onChange={e => set('batchId', e.target.value)} />
          <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={status} onChange={e => set('status', e.target.value)} />
        </div>
        <LoadedList query={query} rows={rows} columns={columns} getRowKey={a => a.id} minWidth={700} plural="assignments" filtered={Boolean(batchId || status)} onClearFilters={clear} />
      </Card>

      {open?.dialog === 'add' && <AssignmentFormDialog onClose={close} />}
      {open?.dialog === 'edit' && <AssignmentFormDialog assignment={open.assignment} onClose={close} />}
      {open?.dialog === 'remove' && (
        <ConfirmDialog
          title={`Remove ${open.assignment.title}?`}
          description="Students no longer see it, and its submissions and marks are hidden. This can't be undone. To stop new submissions only, edit it and set it to Closed."
          confirmLabel="Remove"
          danger
          onConfirm={async () => {
            await removeAssignment(open.assignment.id)
            toast(`Removed ${open.assignment.title}`)
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
