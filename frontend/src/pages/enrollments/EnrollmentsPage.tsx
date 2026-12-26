import { Ellipsis, Plus } from 'lucide-react'
import { useState } from 'react'
import { findBatches, useBatch } from '../../api/batches'
import { enrollmentStatusLabel, useEnrollments } from '../../api/enrollments'
import type { Enrollment, EnrollmentStatus } from '../../api/types'
import { IconButton } from '../../components/IconButton'
import { Lookup } from '../../components/Lookup'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, Select, type BadgeStatus, type Column } from '../../components/ui'
import { knownId, knownValue } from '../../lib/activeFilter'
import { countLabel, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { EnrollDialog } from './EnrollDialog'
import { EnrollmentDialog } from './EnrollmentDialog'

const FILTERS = ['batchId', 'status'] as const
const statusOptions = Object.entries(enrollmentStatusLabel).map(([value, label]) => ({ value, label }))
const badge: Record<EnrollmentStatus, BadgeStatus> = { ENROLLED: 'success', COMPLETED: 'neutral', DROPPED: 'warning', CANCELLED: 'danger' }

export function EnrollmentsPage() {
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<'enroll' | Enrollment | null>(null)
  const close = () => setOpen(null)

  const batchId = knownId(values.batchId)
  const status = knownValue(values.status, statusOptions)
  const enrollments = useEnrollments({ batchId, status, page })
  const batch = useBatch(batchId)
  const batchName = batch.data?.name ?? (batch.isError ? 'Unknown batch' : 'Loading…')

  const columns: Column<Enrollment>[] = [
    { key: 'student', header: 'Student', render: e => <StackedCell main={e.studentName} sub={e.studentEmail} /> },
    { key: 'batch', header: 'Batch', width: 260, render: e => <StackedCell main={e.batchName} sub={e.courseName} /> },
    { key: 'date', header: 'Enrolled on', width: 122, render: e => shortDate(e.enrollmentDate) },
    { key: 'status', header: 'Status', width: 122, render: e => <Badge status={badge[e.status]}>{enrollmentStatusLabel[e.status]}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      width: 84,
      align: 'right',
      render: e => e.status === 'ENROLLED' && <IconButton label={`Change enrollment of ${e.studentName}`} icon={Ellipsis} onClick={() => setOpen(e)} />,
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Enrollments"
        subtitle={enrollments.data && countLabel(enrollments.data.totalElements, 'enrollment', 'enrollments')}
        actions={<Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen('enroll')}>Enroll student</Button>}
      />
      <Card>
        <div className="mb-4 grid items-start gap-3 sm:grid-cols-[1fr_180px]">
          <Lookup
            label="Batch"
            hideLabel
            placeholder="All batches. Type a name or code"
            queryKey={['batches', 'any']}
            load={findBatches}
            selected={batchId ? { value: batchId, label: batchName } : null}
            onSelect={option => set('batchId', option?.value ?? '')}
          />
          <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={status} onChange={e => set('status', e.target.value)} />
        </div>
        <PagedList
          query={enrollments}
          columns={columns}
          getRowKey={e => e.id}
          minWidth={800}
          page={page}
          setPage={setPage}
          plural="enrollments"
          filtered={Boolean(batchId || status)}
          onClearFilters={clear}
        />
      </Card>
      {open === 'enroll' && <EnrollDialog onClose={close} />}
      {open && open !== 'enroll' && <EnrollmentDialog enrollment={open} onClose={close} />}
    </div>
  )
}
