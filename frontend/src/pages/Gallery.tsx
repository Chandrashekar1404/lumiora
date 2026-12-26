import { Download, Plus } from 'lucide-react'
import { useState } from 'react'
import { Lookup, type LookupOption } from '../components/Lookup'
import {
  Badge, Button, Card, ConfirmDialog, Dialog, DialogFooter, EmptyState, Input, Pager, Select, StatTile, Table, useToast, type Column,
} from '../components/ui'

type Payment = { id: number; student: string; course: string; receipt: string; amount: string; status: 'Paid' | 'Pending' | 'Overdue' }

const payments: Payment[] = [
  { id: 1, student: 'Asha Reddy', course: 'Full Stack Java', receipt: 'RCP-2026-000123', amount: '₹25,000', status: 'Paid' },
  { id: 2, student: 'Venkata Subrahmanya Lakshmi Narasimha Rao', course: 'Data Analytics', receipt: 'RCP-2026-000124', amount: '₹18,500', status: 'Pending' },
  { id: 3, student: 'Imran Khan', course: 'Python with Django', receipt: 'RCP-2026-000125', amount: '₹22,000', status: 'Overdue' },
]

const statusBadge = { Paid: 'success', Pending: 'warning', Overdue: 'danger' } as const

const columns: Column<Payment>[] = [
  { key: 'student', header: 'Student name', render: p => p.student },
  { key: 'course', header: 'Course', render: p => p.course },
  { key: 'receipt', header: 'Receipt no.', render: p => p.receipt, mono: true },
  { key: 'amount', header: 'Amount', render: p => p.amount, align: 'right' },
  { key: 'status', header: 'Status', render: p => <Badge status={statusBadge[p.status]}>{p.status}</Badge> },
]

/** Every shared component in every state, for checking against the Figma style tile. */
const courseOptions = [{ value: 'java', label: 'Full Stack Java' }, { value: 'data', label: 'Data Analytics' }]

const students = ['Asha Reddy', 'Bala Krishna', 'Chitra Devi'].map(label => ({ value: label, label }))
async function findStudent(search: string) {
  const options = students.filter(s => s.label.toLowerCase().includes(search.toLowerCase()))
  return { options, total: options.length }
}

export function Gallery() {
  const [student, setStudent] = useState<LookupOption | null>(null)
  const toast = useToast()
  const [open, setOpen] = useState<'form' | 'confirm' | null>(null)
  const [page, setPage] = useState(1)
  const close = () => setOpen(null)

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-8">
      <header>
        <h1 className="text-2xl text-ink">Components</h1>
        <p className="mt-1 text-sm text-ink-muted">Shared building blocks for every Lumiora page.</p>
      </header>

      <Card title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Save changes</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="ghost">View all</Button>
          <Button variant="danger">Delete</Button>
          <Button leftIcon={<Plus className="size-4" />}>New batch</Button>
          <Button loading>Paying</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm" variant="secondary" leftIcon={<Download className="size-4" />}>Export CSV</Button>
        </div>
      </Card>

      <Card title="Badges">
        <div className="flex flex-wrap items-center gap-3">
          <Badge>Draft</Badge>
          <Badge status="success">Paid</Badge>
          <Badge status="warning">Pending</Badge>
          <Badge status="danger">Overdue</Badge>
          <Badge status="accent">New lead</Badge>
          <div className="w-40"><Badge status="warning">Awaiting verification from accounts</Badge></div>
        </div>
      </Card>

      <Card title="Inputs">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Full name" placeholder="Asha Reddy" />
          <Input label="Phone" hint="10 digits, no country code" inputMode="numeric" />
          <Input label="Email" defaultValue="asha@" error="Invalid email format" />
          <Select label="Course" options={courseOptions} placeholder="Choose a course" />
          <Select label="Batch" options={[]} placeholder="Choose a batch" error="Batch is required" />
          <Lookup label="Student" placeholder="Type a name" queryKey={['gallery']} load={findStudent} selected={student} onSelect={setStudent} />
        </div>
      </Card>

      <Card title="Dialogs and messages">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => setOpen('form')}>Form dialog</Button>
          <Button variant="secondary" onClick={() => setOpen('confirm')}>Confirm dialog</Button>
          <Button variant="secondary" onClick={() => toast('Saved changes to Asha Reddy')}>Message</Button>
        </div>
        <Pager page={page} size={20} totalElements={45} totalPages={3} onPage={setPage} />
      </Card>
      {open === 'form' && (
        <Dialog title="Edit user" description="Shown under the title when it helps." onClose={close}>
          <form className="flex flex-col gap-4" onSubmit={e => { e.preventDefault(); close() }}>
            <Input label="First name" defaultValue="Asha" />
            <DialogFooter error="A user with this email already exists" busy={false} submitLabel="Save changes" onCancel={close} />
          </form>
        </Dialog>
      )}
      {open === 'confirm' && (
        <ConfirmDialog title="Deactivate Asha Reddy?" description="Asha Reddy will be signed out." confirmLabel="Deactivate" danger onConfirm={async () => {}} onClose={close} />
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-medium text-ink">Cards and stats</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatTile label="Collected this month" value="₹4,20,000" delta={{ value: '+12%', trend: 'up' }} />
          <StatTile label="Average attendance" value="81%" delta={{ value: '-3%', trend: 'down' }} />
          <StatTile label="Active students" value="1,284" delta={{ value: '0%', trend: 'flat' }} />
        </div>
      </section>

      <Card title="Table" actions={<Button size="sm" variant="secondary">Export CSV</Button>}>
        <Table columns={columns} rows={payments} getRowKey={p => p.id} />
      </Card>

      <Card title="Empty state">
        <Table
          columns={columns}
          rows={[]}
          getRowKey={p => p.id}
          empty={<EmptyState title="No payments yet" description="Payments appear here once a student pays a fee." action={<Button size="sm">Record payment</Button>} />}
        />
      </Card>
    </main>
  )
}
