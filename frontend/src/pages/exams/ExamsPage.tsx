import { ClipboardList, Pencil, Plus, Power, PowerOff } from 'lucide-react'
import { useState } from 'react'
import { examStatusLabel, setExamActive, useExams } from '../../api/exams'
import type { Exam } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { ActiveDialog } from '../../components/ActiveDialog'
import { IconButton, IconLink } from '../../components/IconButton'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, Select, type Column } from '../../components/ui'
import { knownValue } from '../../lib/activeFilter'
import { countLabel, localIsoDate, shortDate } from '../../lib/format'
import { matches } from '../../lib/matches'
import { useListParams } from '../../lib/useListParams'
import { ExamFormDialog } from './ExamFormDialog'
import { examBadge, examsInOrder } from './examOrder'

const FILTERS = ['search', 'status'] as const
const statusOptions = Object.entries(examStatusLabel).map(([value, label]) => ({ value, label }))

/** Exams with their results: admins manage them, trainers enter marks for their own batches. */
export function ExamsPage() {
  const role = useAuth().user!.role
  const canManage = role === 'ADMIN'
  const [today] = useState(() => localIsoDate(new Date()))
  const { values, set, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<{ dialog: 'add' } | { dialog: 'edit' | 'active'; exam: Exam } | null>(null)
  const close = () => setOpen(null)

  const query = useExams()
  const status = knownValue(values.status, statusOptions)
  const all = (query.data ?? []).filter(e => canManage || e.active)
  const rows = examsInOrder(all.filter(e => (!status || e.status === status) && matches(values.search, e.name, e.batchName)), today)

  const columns: Column<Exam>[] = [
    { key: 'name', header: 'Exam', render: e => <StackedCell main={e.name} sub={e.batchName} /> },
    { key: 'date', header: 'Date', width: 124, render: e => shortDate(e.examDate) },
    { key: 'max', header: 'Maximum marks', width: 132, align: 'right', render: e => e.maxMarks },
    { key: 'status', header: 'Status', width: 124, render: e => (e.active ? <Badge status={examBadge[e.status]}>{examStatusLabel[e.status]}</Badge> : <Badge>Inactive</Badge>) },
    {
      key: 'actions',
      header: canManage ? 'Actions' : 'Results',
      width: canManage ? 120 : 88,
      align: 'right',
      render: e => (
        <>
          <IconLink label={`Results of ${e.name}`} icon={ClipboardList} to={`${roleHome(role)}/exams/${e.id}/results`} />
          {canManage && <IconButton label={`Edit ${e.name}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', exam: e })} />}
          {canManage && <IconButton label={`${e.active ? 'Deactivate' : 'Activate'} ${e.name}`} icon={e.active ? PowerOff : Power} onClick={() => setOpen({ dialog: 'active', exam: e })} />}
        </>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Exams & results"
        subtitle={query.data && countLabel(all.length, 'exam', 'exams')}
        actions={canManage && <Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add exam</Button>}
      />
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_160px]">
          <SearchBox label="Search exams" placeholder="Exam or batch" value={values.search} onChange={v => set('search', v)} />
          <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={status} onChange={e => set('status', e.target.value)} />
        </div>
        <LoadedList
          query={query}
          rows={rows}
          columns={columns}
          getRowKey={e => e.id}
          minWidth={canManage ? 720 : 680}
          plural="exams"
          filtered={Boolean(values.search || status)}
          onClearFilters={clear}
        />
      </Card>

      {open?.dialog === 'add' && <ExamFormDialog onClose={close} />}
      {open?.dialog === 'edit' && <ExamFormDialog exam={open.exam} onClose={close} />}
      {open?.dialog === 'active' && (
        <ActiveDialog
          name={open.exam.name}
          active={open.exam.active}
          whenDeactivating="Students and the trainer no longer see the exam, and no marks can be entered. Students keep the results they already have."
          whenActivating="Students and the trainer see it again, and marks can be entered."
          setActive={active => setExamActive(open.exam.id, active)}
          onClose={close}
        />
      )}
    </div>
  )
}
