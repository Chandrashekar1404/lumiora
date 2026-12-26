import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { saveBlob } from '../../lib/saveBlob'
import { fail, ok, refuse, stubApi, type Route } from '../../test/api'
import { makeOrganization } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

vi.mock('../../lib/saveBlob', () => ({ saveBlob: vi.fn() }))
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.mocked(saveBlob).mockClear()
})

const finance = {
  summary: { totalPayable: 90000, totalPaid: 43000, totalBalance: 47000, overdueAmount: 35000, overdueFeeAccounts: 2, successfulPayments: 3, successfulPaymentAmount: 12000.5, cancelledPayments: 1, cancelledPaymentAmount: 500 },
  collectionsByMethod: [{ method: 'UPI', count: 2, amount: 7000.5 }, { method: 'CASH', count: 1, amount: 5000 }],
}
const paths: Record<Role, string> = { SUPER_ADMIN: '/super-admin', ADMIN: '/admin', TRAINER: '/trainer', STUDENT: '/student', COUNSELOR: '/counselor', ACCOUNTANT: '/accountant' }

const start = (role: Role = 'ADMIN', query = '', routes: Record<string, Route> = {}) => {
  const calls = stubApi({
    '/api/reports/finance': ok(finance),
    '/api/reports/enrollments': ok({ totalEnrollments: 5, byStatus: { ENROLLED: 4, COMPLETED: 1, DROPPED: 0, CANCELLED: 0 } }),
    '/api/reports/attendance': ok({ summary: { totalSessions: 10, present: 7, absent: 1, late: 1, halfDay: 1, attendancePercentage: 85 } }),
    '/api/reports/leads': ok({ totalLeads: 6, byStatus: { NEW: 2, CONTACTED: 0, INTERESTED: 0, FOLLOW_UP: 0, CONVERTED: 3, LOST: 1 }, conversionPercentage: 75 }),
    '/api/reports/export/': ok('csv'),
    '/api/organizations': ok([makeOrganization({ id: 3, name: 'North Campus' })]),
    ...routes,
  })
  renderAt(`${paths[role]}/reports${query}`, signedIn(role))
  return calls
}
const card = (name: string) => within(screen.getByRole('region', { name }))
const reports = (calls: string[]) => calls.filter(c => c.startsWith('/api/reports/'))
const MONTH = 'fromDate=2026-12-01&toDate=2026-12-26'

it('loads every report for the chosen period', async () => {
  const calls = start()
  expect(await card('Collected').findByText('₹12,000.50')).toBeInTheDocument()
  expect(reports(calls).sort()).toEqual(['attendance', 'enrollments', 'finance', 'leads'].map(r => `/api/reports/${r}?${MONTH}`))
  expect(card('Collected').getByText('3 payments')).toBeInTheDocument()
  expect(card('Collected').getByText('₹7,000.50')).toBeInTheDocument()
  expect(card('Collected').getByText('1 cancelled payment, ₹500')).toBeInTheDocument()
  expect(await card('Attendance').findByText('85.0%')).toBeInTheDocument()
  expect(await card('Leads').findByText('75.0%')).toBeInTheDocument()
  expect(await card('Enrollments').findByText('Enrolled')).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'all' } })
  await waitFor(() => expect(calls).toContain('/api/reports/leads'))
  expect(screen.getByTestId('where')).toHaveAttribute('data-search', '?period=all')
})

it('says which figures are as of today', async () => {
  start()
  const fees = card('Fees')
  expect(fees.getByText('As of today, whatever the period')).toBeInTheDocument()
  expect(await fees.findByText('₹90,000')).toBeInTheDocument()
  for (const text of ['Total after discounts', '₹43,000', '₹47,000', '₹35,000']) expect(fees.getByText(text)).toBeInTheDocument()
})

it('shows a dash when there is nothing to count', async () => {
  start('ADMIN', '', {
    '/api/reports/attendance': ok({ summary: { totalSessions: 0, present: 0, absent: 0, late: 0, halfDay: 0, attendancePercentage: 0 } }),
    '/api/reports/leads': ok({ totalLeads: 2, byStatus: { NEW: 2, CONVERTED: 0, LOST: 0 }, conversionPercentage: 0 }),
  })
  expect(await card('Attendance').findByText('—')).toBeInTheDocument()
  expect(await card('Leads').findByText('—')).toBeInTheDocument()
})

it('a custom period with the end before the start is refused and nothing is loaded', async () => {
  const calls = start('ADMIN', '?period=custom&from=2026-12-10&to=2026-12-01')
  expect(screen.getByLabelText('To')).toHaveAccessibleDescription('The end is before the start')
  expect(screen.queryByRole('region', { name: 'Collected' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-10' } })
  await waitFor(() => expect(reports(calls)).toHaveLength(4))
  expect(reports(calls)[0]).toContain('fromDate=2026-12-10&toDate=2026-12-10')
})

it('a custom period without dates asks for them first', () => {
  const calls = start('ADMIN', '?period=custom')
  expect(screen.getByText('Choose the first or last day.')).toBeInTheDocument()
  expect(reports(calls)).toEqual([])
})

it('an accountant sees finance only and can export payments only', async () => {
  const calls = start('ACCOUNTANT')
  expect(await card('Collected').findByText('₹12,000.50')).toBeInTheDocument()
  expect(reports(calls)).toEqual([`/api/reports/finance?${MONTH}`])
  expect(screen.queryByRole('region', { name: 'Leads' })).not.toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /^Export/ })).toHaveLength(1)
})

it('a super admin can choose one organization', async () => {
  const calls = start('SUPER_ADMIN')
  await screen.findByRole('option', { name: 'North Campus' })
  expect(screen.getByLabelText('Organization')).toHaveDisplayValue('All organizations')
  fireEvent.change(screen.getByLabelText('Organization'), { target: { value: '3' } })
  await waitFor(() => expect(calls).toContain(`/api/reports/leads?organizationId=3&${MONTH}`))
  await userEvent.click(screen.getByRole('button', { name: 'Export leads as CSV' }))
  await waitFor(() => expect(calls).toContain(`/api/reports/export/leads?organizationId=3&${MONTH}`))
})

it('exports the chosen period as CSV', async () => {
  const calls = start('ADMIN', '?period=last-month', { '/api/reports/export/attendance': refuse(400, 'Too many rows') })
  await card('Collected').findByText('₹12,000.50')
  await userEvent.click(screen.getByRole('button', { name: 'Export payments as CSV' }))
  await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'lumiora-payments-2026-11-01-to-2026-11-30.csv'))
  expect(calls).toContain('/api/reports/export/payments?fromDate=2026-11-01&toDate=2026-11-30')
  await userEvent.click(screen.getByRole('button', { name: 'Export attendance as CSV' }))
  expect(await card('Attendance').findByRole('alert')).toHaveTextContent('Too many rows')
})

it('one failed report does not hide the others', async () => {
  start('ADMIN', '', { '/api/reports/attendance': fail(500) })
  expect(await card('Attendance').findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(await card('Leads').findByText('75.0%')).toBeInTheDocument()
})
