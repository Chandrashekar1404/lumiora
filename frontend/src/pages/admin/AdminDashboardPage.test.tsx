import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { DashboardOverview } from '../../api/types'
import { fail, ok, stubApi, type Reply } from '../../test/api'
import { renderAt, signedIn } from '../../test/renderApp'

const overview: DashboardOverview = {
  scopeType: 'ORGANIZATION', organizationId: 1, totalOrganizations: 1,
  totalStudents: 412, totalTrainers: 12, totalCounselors: 3, totalAccountants: 2, totalCourses: 8, activeCourses: 6,
  batchesByStatus: { ONGOING: 9, UPCOMING: 3 },
  enrollmentsByStatus: { ENROLLED: 380 },
  attendanceLast30Days: { PRESENT: 900 },
  attendancePercentageLast30Days: 86.43,
  leadsByStatus: { NEW: 48, CONTACTED: 31, INTERESTED: 20, FOLLOW_UP: 19, CONVERTED: 12, LOST: 10 },
  busiestBatches: [],
}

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
