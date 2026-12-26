import { GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useCourseOptions } from '../../api/courses'
import { leadSourceLabel, leadStatusLabel, removeLead, useFollowUpsDue, useLeads } from '../../api/leads'
import { useCounselorOptions } from '../../api/people'
import type { Lead, LeadStatus } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { leadsCounselors, roleHome } from '../../auth/roles'
import { IconButton } from '../../components/IconButton'
import { PagedList } from '../../components/PagedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, ConfirmDialog, Select, Tabs, useToast, type BadgeStatus, type Column } from '../../components/ui'
import { knownId, knownValue } from '../../lib/activeFilter'
import { cn } from '../../lib/cn'
import { countLabel, localIsoDate, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { AssignLeadsDialog } from './AssignLeadsDialog'
import { ConvertLeadDialog } from './ConvertLeadDialog'
import { LeadFormDialog } from './LeadFormDialog'
import { isOpenLead, leadName } from './leadLabels'

const PARAMS = ['view', 'search', 'status', 'source', 'courseId', 'counselorId'] as const
const statusOptions = Object.entries(leadStatusLabel).map(([value, label]) => ({ value, label }))
const sourceOptions = Object.entries(leadSourceLabel).map(([value, label]) => ({ value, label }))

const badge: Record<LeadStatus, BadgeStatus> = {
  NEW: 'accent', CONTACTED: 'neutral', INTERESTED: 'neutral', FOLLOW_UP: 'neutral', CONVERTED: 'success', LOST: 'danger',
}

/** The counselor filter's choice for leads nobody has, as the URL holds it. */
const NOBODY = 'none'
const nobodyOption = { value: NOBODY, label: 'Not assigned' }

function Tick({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled: boolean; onChange: (checked: boolean) => void }) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      title={disabled ? undefined : label}
      checked={checked}
      disabled={disabled}
      onChange={e => onChange(e.target.checked)}
      className="block size-4 accent-accent disabled:opacity-40"
    />
  )
}

function FollowUp({ lead, today }: { lead: Lead; today: string }) {
  if (!lead.followUpDate) return '—'
  const due = isOpenLead(lead) && lead.followUpDate <= today
  return (
    <>
      <div>{shortDate(lead.followUpDate)}</div>
      {due && <div className="mt-1">{lead.followUpDate < today ? <Badge status="danger">Overdue</Badge> : <Badge status="warning">Today</Badge>}</div>}
    </>
  )
}

export function LeadsPage() {
  const role = useAuth().user!.role
  const canAssign = leadsCounselors(role)
  const canClose = role !== 'TEAM_LEADER'
  const { values, page, set, setPage, clear } = useListParams(PARAMS)
  const [open, setOpen] = useState<{ dialog: 'add' | 'assign' } | { dialog: 'convert' | 'edit' | 'remove'; lead: Lead } | null>(null)
  const [today] = useState(() => localIsoDate(new Date()))
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const close = () => setOpen(null)

  const dueView = values.view === 'due'
  const status = knownValue(values.status, statusOptions)
  const source = knownValue(values.source, sourceOptions)
  const courseId = knownId(values.courseId)
  const unassigned = canAssign && values.counselorId === NOBODY
  const counselorId = canAssign && !unassigned ? knownId(values.counselorId) : ''
  const all = useLeads({ search: values.search, status, source, courseId, counselorId, unassigned: unassigned ? 'true' : '', page }, !dueView)
  const due = useFollowUpsDue(page, undefined, dueView)
  const leads = dueView ? due : all
  const courses = useCourseOptions(!dueView)
  const counselors = useCounselorOptions(canAssign && !dueView)

  // Ticks belong to the list they were made in: another filter or page starts without any.
  const listKey = JSON.stringify([values, page])
  const [ticked, setTicked] = useState<{ listKey: string; ids: number[] }>({ listKey, ids: [] })
  const openRows = (leads.data?.content ?? []).filter(isOpenLead)
  const selected = ticked.listKey === listKey ? openRows.filter(l => ticked.ids.includes(l.id)) : []
  const select = (rows: Lead[]) => setTicked({ listKey, ids: rows.map(l => l.id) })
  const isSelected = (lead: Lead) => selected.some(l => l.id === lead.id)

  const tickColumn: Column<Lead> = {
    key: 'tick',
    header: (
      <Tick
        label="Select all open leads on this page"
        checked={openRows.length > 0 && selected.length === openRows.length}
        disabled={openRows.length === 0}
        onChange={checked => select(checked ? openRows : [])}
      />
    ),
    width: 44,
    render: l => (
      <Tick
        label={`Select ${leadName(l)}`}
        checked={isSelected(l)}
        disabled={!isOpenLead(l)}
        onChange={checked => select(checked ? [...selected, l] : selected.filter(s => s.id !== l.id))}
      />
    ),
  }

  const columns: Column<Lead>[] = [
    ...(canAssign ? [tickColumn] : []),
    { key: 'name', header: 'Lead', render: l => <StackedCell main={leadName(l)} sub={l.phone} /> },
    { key: 'course', header: 'Course', width: 180, render: l => <StackedCell main={l.courseName ?? 'Not decided'} sub={leadSourceLabel[l.source]} /> },
    ...(canAssign ? [{ key: 'counselor', header: 'Counselor', width: 140, render: (l: Lead) => l.counselorName ?? 'Not assigned' }] : []),
    { key: 'followUp', header: 'Follow-up', width: 122, render: l => <FollowUp lead={l} today={today} /> },
    { key: 'status', header: 'Status', width: 122, render: l => <Badge status={badge[l.status]}>{leadStatusLabel[l.status]}</Badge> },
    {
      key: 'actions',
      header: 'Actions',
      width: canClose ? 124 : 80,
      align: 'right',
      render: l => (
        <>
          {canClose && isOpenLead(l) && <IconButton label={`Convert ${leadName(l)} to a student`} icon={GraduationCap} onClick={() => setOpen({ dialog: 'convert', lead: l })} />}
          <IconButton label={`Edit ${leadName(l)}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', lead: l })} />
          {canClose && <IconButton label={`Remove ${leadName(l)}`} icon={Trash2} onClick={() => setOpen({ dialog: 'remove', lead: l })} />}
        </>
      ),
    },
  ]
  const home = `${roleHome(role)}/leads`

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leads"
        subtitle={leads.data && countLabel(leads.data.totalElements, dueView ? 'follow-up due' : 'lead', dueView ? 'follow-ups due' : 'leads')}
        actions={<Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add lead</Button>}
      />
      <Tabs
        label="Lead views"
        items={[
          { to: home, label: 'All leads', current: !dueView },
          { to: `${home}?view=due`, label: 'Follow-ups due', current: dueView },
        ]}
      />
      <Card>
        {!dueView && (
          <div className={cn('mb-4 grid gap-3 sm:grid-cols-2', canAssign ? 'lg:grid-cols-[1fr_130px_140px_160px_160px]' : 'lg:grid-cols-[1fr_150px_160px_200px]')}>
            <SearchBox label="Search leads" placeholder="Name, email or phone" value={values.search} onChange={v => set('search', v)} />
            <Select label="Status" hideLabel placeholder="Any status" options={statusOptions} value={status} onChange={e => set('status', e.target.value)} />
            <Select label="Source" hideLabel placeholder="Any source" options={sourceOptions} value={source} onChange={e => set('source', e.target.value)} />
            <Select label="Course" hideLabel placeholder="All courses" options={courses.options} value={courseId} onChange={e => set('courseId', e.target.value)} />
            {canAssign && (
              <Select label="Counselor" hideLabel placeholder="All counselors" options={[nobodyOption, ...counselors.options]} value={unassigned ? NOBODY : counselorId} onChange={e => set('counselorId', e.target.value)} />
            )}
          </div>
        )}
        {selected.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <span className="text-sm text-ink">{countLabel(selected.length, 'lead', 'leads')} selected</span>
            <Button size="sm" onClick={() => setOpen({ dialog: 'assign' })}>Assign</Button>
            <Button size="sm" variant="secondary" onClick={() => select([])}>Clear</Button>
          </div>
        )}
        <PagedList
          query={leads}
          columns={columns}
          getRowKey={l => l.id}
          minWidth={canAssign ? 924 : 760}
          page={page}
          setPage={setPage}
          plural="leads"
          emptyTitle={dueView ? 'No follow-ups due' : undefined}
          filtered={!dueView && Boolean(values.search || status || source || courseId || counselorId || unassigned)}
          onClearFilters={clear}
        />
      </Card>

      {open?.dialog === 'add' && <LeadFormDialog onClose={close} />}
      {open?.dialog === 'assign' && <AssignLeadsDialog leads={selected} onDone={() => select([])} onClose={close} />}
      {open?.dialog === 'edit' && <LeadFormDialog lead={open.lead} onClose={close} />}
      {open?.dialog === 'convert' && <ConvertLeadDialog lead={open.lead} onClose={close} />}
      {open?.dialog === 'remove' && (
        <ConfirmDialog
          title={`Remove ${leadName(open.lead)}?`}
          description="It disappears from every list and count. This can't be undone, and its phone number and email can't be used for a new lead."
          confirmLabel="Remove lead"
          danger
          onConfirm={async () => {
            await removeLead(open.lead.id)
            toast(`Removed ${leadName(open.lead)}`)
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
