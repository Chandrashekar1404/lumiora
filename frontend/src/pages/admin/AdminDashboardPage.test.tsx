import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DashboardOverview } from '../../api/types'
import { overview } from '../../test/fixtures'
import { fail, ok, stubApi, type Reply } from '../../test/api'
import { renderAt, signedIn } from '../../test/renderApp'

const finance = { summary: { overdueFeeAccounts: 37, overdueAmount: 310000 } }

/** Stubs every endpoint the dashboard uses; pass overrides to change one. */
function stubDashboard(overrides: Record<string, Reply> = {}) {
  return stubApi({
    '/api/dashboard/me': ok({ role: 'ADMIN', unreadNotifications: 0, admin: overview }),
    '/api/dashboard/finance': ok(finance),
    '/api/reports/enrollments': ok({ totalEnrollments: 0 }),
    '/api/timetable': ok([]),
    '/api/payments': ok({ content: [], page: 0, size: 5, totalElements: 0, totalPages: 0, first: true, last: true }),
    ...overrides,
  })
}

const withAdmin = (admin: Partial<DashboardOverview>) =>
  ok({ role: 'ADMIN', unreadNotifications: 0, admin: { ...overview, ...admin } })

function tile(label: string) {
  return within(screen.getByText(label).parentElement!)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('header', () => {
  it('shows the page title, the date and the overdue fee accounts', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(await screen.findByText('Wednesday, 16 December 2026 · 37 fee accounts overdue')).toBeInTheDocument()
  })

  it('shows only the date when nothing is overdue', async () => {
    stubDashboard({ '/api/dashboard/finance': ok({ summary: { overdueFeeAccounts: 0, overdueAmount: 0 } }) })
    renderAt('/admin', signedIn('ADMIN'))
    expect(await screen.findByText('Wednesday, 16 December 2026')).toBeInTheDocument()
  })
})

describe('KPI row', () => {
  it('shows students, active batches, attendance and overdue fees', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await tile('Students').findByText('412')).toBeInTheDocument()
    expect(tile('Active batches').getByText('9')).toBeInTheDocument()
    expect(tile('Attendance, last 30 days').getByText('86.4%')).toBeInTheDocument()
    expect(await tile('Overdue fees').findByText('₹3,10,000')).toBeInTheDocument()
  })

  it('shows a dash when no attendance has been recorded', async () => {
    stubDashboard({ '/api/dashboard/me': withAdmin({ attendancePercentageLast30Days: null, batchesByStatus: {} }) })
    renderAt('/admin', signedIn('ADMIN'))
    expect(await tile('Students').findByText('412')).toBeInTheDocument()
    expect(tile('Attendance, last 30 days').getByText('—')).toBeInTheDocument()
    expect(tile('Active batches').getByText('0')).toBeInTheDocument()
    expect(document.body.innerHTML).not.toContain('null%')
  })

  it.each([
    ['no records at all', {}],
    ['only zero counts', { PRESENT: 0, ABSENT: 0 }],
  ])('shows a dash instead of zero percent with %s', async (_case, attendanceLast30Days) => {
    stubDashboard({ '/api/dashboard/me': withAdmin({ attendancePercentageLast30Days: 0, attendanceLast30Days }) })
    renderAt('/admin', signedIn('ADMIN'))
    expect(await tile('Attendance, last 30 days').findByText('—')).toBeInTheDocument()
  })

  it('still shows 0.0% when everyone really was absent', async () => {
    stubDashboard({ '/api/dashboard/me': withAdmin({ attendancePercentageLast30Days: 0, attendanceLast30Days: { ABSENT: 4 } }) })
    renderAt('/admin', signedIn('ADMIN'))
    expect(await tile('Attendance, last 30 days').findByText('0.0%')).toBeInTheDocument()
  })

  it('says it could not load and retries on request', async () => {
    const calls = stubDashboard({ '/api/dashboard/me': fail(500) })
    renderAt('/admin', signedIn('ADMIN'))
    const kpis = within(await screen.findByRole('region', { name: 'Key figures' }))
    expect(await kpis.findByText("Couldn't load this.")).toBeInTheDocument()
    const before = calls.filter(c => c === '/api/dashboard/me').length
    await userEvent.click(kpis.getByRole('button', { name: 'Try again' }))
    expect(calls.filter(c => c === '/api/dashboard/me').length).toBe(before + 1)
  })
})

describe('enrollments chart', () => {
  const months: Record<string, number> = { '07': 52, '08': 61, '09': 58, '10': 73, '11': 80, '12': 88 }
  const trend = Object.fromEntries(
    Object.entries(months).map(([m, n]) => [`/api/reports/enrollments?fromDate=2026-${m}-01`, ok({ totalEnrollments: n })]),
  )
  const card = () => within(screen.getByRole('region', { name: 'Enrollments' }))

  it('plots the last 6 months with the current month highlighted', async () => {
    stubDashboard(trend)
    renderAt('/admin', signedIn('ADMIN'))
    const chart = await card().findByRole('img', { name: /^Enrollments per month/ })
    expect(chart).toHaveAccessibleName('Enrollments per month: Jul 52, Aug 61, Sep 58, Oct 73, Nov 80, Dec 88')
    expect(card().getByText('Last 6 months · 412 new students')).toBeInTheDocument()
    const highlighted = chart.querySelectorAll('.bg-accent-bright')
    expect(highlighted).toHaveLength(1)
    expect(highlighted[0]).toHaveAttribute('data-month', 'Dec')
  })

  it('draws flat bars when there were no enrollments', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByText('Last 6 months · 0 new students')).toBeInTheDocument()
    expect(document.body.innerHTML).not.toContain('NaN')
  })

  it('fails on its own without hiding the rest of the page', async () => {
    stubDashboard({ '/api/reports/enrollments': fail(500) })
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByText("Couldn't load this.")).toBeInTheDocument()
    expect(tile('Students').getByText('412')).toBeInTheDocument()
  })
})

describe('lead pipeline', () => {
  const card = () => within(screen.getByRole('region', { name: 'Lead pipeline' }))

  it('lists the open stages in order with their counts', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    const rows = await card().findAllByRole('listitem')
    expect(rows.map(r => r.textContent)).toEqual(['New48', 'Contacted31', 'Interested20', 'Follow-up19', 'Converted12'])
  })

  it('shows the share of all leads that converted, lost leads included', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByText('9% of leads converted')).toBeInTheDocument()
  })

  it('says so when there are no leads', async () => {
    stubDashboard({ '/api/dashboard/me': withAdmin({ leadsByStatus: {} }) })
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByText('No leads yet')).toBeInTheDocument()
    expect(card().queryByText(/of leads converted/)).not.toBeInTheDocument()
    expect(document.body.innerHTML).not.toContain('NaN')
  })

  it('links to the leads page', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByRole('link', { name: 'Open' })).toHaveAttribute('href', '/admin/leads')
  })
})

describe("today's classes", () => {
  const cls = (id: number, startTime: string, endTime: string, extra: object = {}) => ({
    id, dayOfWeek: 'WEDNESDAY', startTime, endTime, room: 'Lab 2', topic: null, active: true, batchStartDate: '2026-01-01', batchEndDate: '2027-12-31',
    batchName: 'Batch 14', courseName: 'Java Full Stack', trainerName: 'Rahul Verma', ...extra,
  })
  const card = () => within(screen.getByRole('region', { name: "Today's classes" }))

  it('lists today in time order with a status for each class', async () => {
    stubDashboard({
      '/api/timetable': ok([
        cls(2, '14:00:00', '15:30:00', { courseName: 'UI/UX Foundations', batchName: 'Batch 3', trainerName: 'Arjun Nair', room: null }),
        cls(1, '09:30:00', '11:00:00'),
        cls(3, '09:30:00', '11:00:00', { dayOfWeek: 'MONDAY' }),
      ]),
    })
    renderAt('/admin', signedIn('ADMIN'))
    const rows = await card().findAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(card().getByText('2 sessions')).toBeInTheDocument()
    const first = within(rows[0])
    expect(first.getByText('09:30')).toBeInTheDocument()
    expect(first.getByText('Java Full Stack · Batch 14')).toBeInTheDocument()
    expect(first.getByText('Rahul Verma · Lab 2')).toBeInTheDocument()
    expect(first.getByText('In progress')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Upcoming')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Arjun Nair · No room')).toBeInTheDocument()
  })

  it('says so when there are no classes today', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByText('No classes today')).toBeInTheDocument()
  })

  it('links to the timetable', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByRole('link', { name: 'Timetable' })).toHaveAttribute('href', '/admin/timetable')
  })
})

describe('recent payments', () => {
  const page = (content: object[], totalElements = content.length) =>
    ok({ content, page: 0, size: 5, totalElements, totalPages: 1, first: true, last: true })
  const payment = (id: number, extra: object = {}) => ({
    id, receiptNumber: `RCP-2412-031${id}`, studentName: 'Ananya Reddy', amount: 24000, paymentDate: '2026-12-16',
    paymentMethod: 'ONLINE', status: 'SUCCESS', ...extra,
  })
  const card = () => within(screen.getByRole('region', { name: 'Recent payments' }))

  it('shows receipt, student, amount, method and status', async () => {
    stubDashboard({
      '/api/payments?size=5': page([payment(8), payment(7, { studentName: 'Vikram Rao', paymentMethod: 'CARD', status: 'CANCELLED' })]),
      '/api/payments?from=': page([], 3),
    })
    renderAt('/admin', signedIn('ADMIN'))
    const receipt = await card().findByText('RCP-2412-0318')
    expect(receipt).toHaveClass('font-mono')
    const row = within(receipt.closest('tr')!)
    expect(row.getByText('Ananya Reddy')).toBeInTheDocument()
    expect(row.getByText('₹24,000')).toBeInTheDocument()
    expect(row.getByText('Online')).toBeInTheDocument()
    expect(row.getByText('Paid')).toBeInTheDocument()
    expect(within(card().getByText('Vikram Rao').closest('tr')!).getByText('Cancelled')).toBeInTheDocument()
    expect(await card().findByText('3 payments today')).toBeInTheDocument()
  })

  it('uses the singular for one payment today', async () => {
    stubDashboard({ '/api/payments?size=5': page([payment(8)]), '/api/payments?from=': page([], 1) })
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByText('1 payment today')).toBeInTheDocument()
  })

  it('says so when there are no payments yet', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByText('No payments yet')).toBeInTheDocument()
  })

  it('links to fees and payments', async () => {
    stubDashboard()
    renderAt('/admin', signedIn('ADMIN'))
    expect(await card().findByRole('link', { name: 'View all' })).toHaveAttribute('href', '/admin/fees/payments')
  })
})
