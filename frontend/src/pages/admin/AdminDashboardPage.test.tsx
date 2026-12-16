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
    expect(rows.map(r => r.textContent)).toEqual(['New48', 'Contacted31', 'Interested20', 'Follow-up due19', 'Converted12'])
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
