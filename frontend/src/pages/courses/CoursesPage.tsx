import { Pencil, Plus, Power, PowerOff } from 'lucide-react'
import { useState } from 'react'
import { setCourseActive, useCourses } from '../../api/courses'
import type { Course } from '../../api/types'
import { useAuth } from '../../auth/authContext'
import { ActiveDialog } from '../../components/ActiveDialog'
import { IconButton } from '../../components/IconButton'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, Select, type Column } from '../../components/ui'
import { activeOptions, knownValue } from '../../lib/activeFilter'
import { cn } from '../../lib/cn'
import { countLabel, formatMoney } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { CourseFormDialog } from './CourseFormDialog'
import { CourseTabs } from './CourseTabs'

const FILTERS = ['search', 'status'] as const

export function CoursesPage() {
  // Counselors look courses up; the backend shows them active ones only.
  const canManage = useAuth().user!.role === 'ADMIN'
  const { values, page, set, setPage, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<{ dialog: 'add' } | { dialog: 'edit' | 'active'; course: Course } | null>(null)
  const close = () => setOpen(null)

  const status = canManage ? knownValue(values.status, activeOptions) : ''
  const courses = useCourses({ search: values.search, active: status && String(status === 'ACTIVE'), page })

  const columns: Column<Course>[] = [
    { key: 'name', header: 'Course', render: c => <StackedCell main={c.name} sub={c.duration || 'No duration'} /> },
    { key: 'code', header: 'Code', width: 170, mono: true, render: c => c.code },
    { key: 'fee', header: 'Fee', width: 120, align: 'right', render: c => (c.fee === null ? '—' : formatMoney(c.fee)) },
  ]
  if (canManage) {
    columns.push(
      { key: 'status', header: 'Status', width: 116, render: c => (c.active ? <Badge status="success">Active</Badge> : <Badge>Inactive</Badge>) },
      {
        key: 'actions',
        header: 'Actions',
        width: 96,
        align: 'right',
        render: c => (
          <>
            <IconButton label={`Edit ${c.name}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', course: c })} />
            <IconButton label={`${c.active ? 'Deactivate' : 'Activate'} ${c.name}`} icon={c.active ? PowerOff : Power} onClick={() => setOpen({ dialog: 'active', course: c })} />
          </>
        ),
      },
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Courses"
        subtitle={courses.data && countLabel(courses.data.totalElements, 'course', 'courses')}
        actions={canManage && <Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add course</Button>}
      />
      <CourseTabs />
      <Card>
        <div className={cn('mb-4 grid gap-3', canManage && 'sm:grid-cols-[1fr_180px]')}>
          <SearchBox label="Search courses" placeholder="Name or code" value={values.search} onChange={v => set('search', v)} />
          {canManage && <Select label="Status" hideLabel placeholder="Any status" options={activeOptions} value={status} onChange={e => set('status', e.target.value)} />}
        </div>
        <PagedList
          query={courses}
          columns={columns}
          getRowKey={c => c.id}
          minWidth={canManage ? 760 : 520}
          page={page}
          setPage={setPage}
          plural="courses"
          filtered={Boolean(values.search || status)}
          onClearFilters={clear}
        />
      </Card>

      {open?.dialog === 'add' && <CourseFormDialog onClose={close} />}
      {open?.dialog === 'edit' && <CourseFormDialog course={open.course} onClose={close} />}
      {open?.dialog === 'active' && (
        <ActiveDialog
          name={open.course.name}
          active={open.course.active}
          whenDeactivating="It can't be chosen for new batches. Its existing batches and students stay as they are."
          whenActivating="It can be chosen for new batches again."
          setActive={active => setCourseActive(open.course.id, active)}
          onClose={close}
        />
      )}
    </div>
  )
}
