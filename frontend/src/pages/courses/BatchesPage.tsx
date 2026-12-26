import { Pencil, Plus, Power, PowerOff } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { batchStatusLabel, setBatchActive, useBatches } from '../../api/batches'
import { useCourseOptions } from '../../api/courses'
import type { Batch, BatchStatus } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { ActiveDialog } from '../../components/ActiveDialog'
import { IconButton } from '../../components/IconButton'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, Select, type BadgeStatus, type Column } from '../../components/ui'
import { knownId, knownValue } from '../../lib/activeFilter'
import { countLabel, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { BatchFormDialog } from './BatchFormDialog'
import { CourseTabs } from './CourseTabs'

const FILTERS = ['search', 'courseId', 'status'] as const
const statusOptions = Object.entries(batchStatusLabel).map(([value, label]) => ({ value, label }))
const badge: Record<BatchStatus, BadgeStatus> = { UPCOMING: 'neutral', ONGOING: 'success', COMPLETED: 'neutral', CANCELLED: 'danger' }

function Seats({ batch, to }: { batch: Batch; to?: string }) {
  const text = `${batch.enrolledCount} of ${batch.capacity}`
  return (
    <>
      <div>
        {to ? (
          <Link to={to} aria-label={`${text} seats taken in ${batch.name}`} className="font-medium text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset">
            {text}
          </Link>
        ) : (
          text
        )}
      </div>
      {batch.availableSeats === 0 && <div className="text-xs text-ink-muted">Full</div>}
    </>
  )
}

export function BatchesPage() {
  const role = useAuth().user!.role
  const canManage = role === 'ADMIN'
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<{ dialog: 'add' } | { dialog: 'edit' | 'active'; batch: Batch } | null>(null)
  const close = () => setOpen(null)

  const courseOptions = useCourseOptions().options
  const status = knownValue(values.status, statusOptions)
  const courseId = knownId(values.courseId)
  const batches = useBatches({ search: values.search, courseId, status, page })

  const columns: Column<Batch>[] = [
    { key: 'name', header: 'Batch', render: b => <StackedCell main={b.name} sub={`${b.code} · ${b.courseName}`} /> },
    {
      key: 'dates',
      header: 'Dates',
      width: 216,
      render: b => <StackedCell main={`${shortDate(b.startDate)} to ${shortDate(b.endDate)}`} sub={`${b.startTime.slice(0, 5)} to ${b.endTime.slice(0, 5)}`} />,
    },
    { key: 'trainer', header: 'Trainer', width: 126, render: b => b.trainerName ?? 'Not assigned' },
    { key: 'seats', header: 'Seats', width: 92, render: b => <Seats batch={b} to={canManage ? `${roleHome(role)}/enrollments?batchId=${b.id}` : undefined} /> },
    { key: 'status', header: 'Status', width: 112, render: b => (b.active ? <Badge status={badge[b.status]}>{batchStatusLabel[b.status]}</Badge> : <Badge>Inactive</Badge>) },
  ]
  if (canManage) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      render: b => (
        <>
          <IconButton label={`Edit ${b.name}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', batch: b })} />
          <IconButton label={`${b.active ? 'Deactivate' : 'Activate'} ${b.name}`} icon={b.active ? PowerOff : Power} onClick={() => setOpen({ dialog: 'active', batch: b })} />
        </>
      ),
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Batches"
        subtitle={batches.data && countLabel(batches.data.totalElements, 'batch', 'batches')}
        actions={canManage && <Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add batch</Button>}
      />
      <CourseTabs />
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_160px]">
          <SearchBox label="Search batches" placeholder="Name or code" value={values.search} onChange={v => set('search', v)} />
          <Select label="Course" hideLabel placeholder="All courses" options={courseOptions} value={courseId} onChange={e => set('courseId', e.target.value)} />
          <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={status} onChange={e => set('status', e.target.value)} />
        </div>
        <PagedList
          query={batches}
          columns={columns}
          getRowKey={b => b.id}
          minWidth={canManage ? 880 : 780}
          page={page}
          setPage={setPage}
          plural="batches"
          filtered={Boolean(values.search || courseId || status)}
          onClearFilters={clear}
        />
      </Card>

      {open?.dialog === 'add' && <BatchFormDialog onClose={close} />}
      {open?.dialog === 'edit' && <BatchFormDialog batch={open.batch} onClose={close} />}
      {open?.dialog === 'active' && (
        <ActiveDialog
          name={open.batch.name}
          active={open.batch.active}
          whenDeactivating={
            open.batch.enrolledCount > 0
              ? `Nobody can be enrolled in it. Its ${countLabel(open.batch.enrolledCount, 'student stays', 'students stay')} enrolled.`
              : 'Nobody can be enrolled in it.'
          }
          whenActivating="Students can be enrolled in it again while it is upcoming or ongoing."
          setActive={active => setBatchActive(open.batch.id, active)}
          onClose={close}
        />
      )}
    </div>
  )
}
