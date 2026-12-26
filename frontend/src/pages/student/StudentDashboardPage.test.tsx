import { screen, within } from '@testing-library/react'
import { dueState } from '../../api/assignments'
import type { StudentDashboard } from '../../api/types'
import { fail, ok, stubApi, type Reply } from '../../test/api'
import { renderAt, signedIn } from '../../test/renderApp'

const student: StudentDashboard = {
  activeEnrollments: 1,
  attendance: { totalSessions: 70, present: 58, absent: 8, late: 2, halfDay: 2, attendancePercentage: 86.43 },
  outstandingFees: 18000.5, nextFeeDueDate: '2027-01-31', upcomingExams: 1, pendingAssignments: 2, certificates: 0,
}

const me = (extra: Partial<StudentDashboard> = {}) =>
  ok({ role: 'STUDENT', unreadNotifications: 0, student: { ...student, ...extra } })

const assignment = (id: number, title: string, dueDate: string, extra: object = {}) => ({
  id, title, dueDate, status: 'OPEN', batchName: 'Batch 14', ...extra,
})

const cls = (id: number, extra: object = {}) => ({
  id, dayOfWeek: 'WEDNESDAY', startTime: '09:30:00', endTime: '11:00:00', room: 'Lab 2', topic: null, active: true,
  batchName: 'Batch 14', batchStatus: 'ONGOING', batchStartDate: '2026-01-01', batchEndDate: '2027-12-31', courseName: 'Java Full Stack', trainerName: 'Rahul Verma', ...extra,
})

function open(overrides: Record<string, Reply> = {}) {
  const calls = stubApi({
    '/api/dashboard/me': me(),
    '/api/timetable/me': ok([]),
    '/api/assignments/me': ok([]),
    '/api/assignment-submissions/me': ok([]),
    '/api/exams/me': ok([]),
    ...overrides,
  })
  renderAt('/student', signedIn('STUDENT'))
  return calls
}

const kpis = () => within(screen.getByRole('region', { name: 'Key figures' }))
const tile = (label: string) => within(kpis().getByText(label).parentElement!)
const findCard = async (name: string) => within(await screen.findByRole('region', { name }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it.each([
  ['2026-12-16T23:59:00', 'today'],
  ['2026-12-16T09:00:00', 'overdue'],
  ['2026-12-15T23:59:00', 'overdue'],
  ['2026-12-17T00:00:00', 'later'],
])('an assignment due %s is %s', (due, state) => {
  expect(dueState(due, new Date(2026, 11, 16, 10, 0))).toBe(state)
})

it('shows the key figures and the next fee date', async () => {
  open()
  expect(await tile('Attendance').findByText('86.4%')).toBeInTheDocument()
  expect(tile('Fees to pay').getByText('₹18,000.50')).toBeInTheDocument()
  expect(tile('Upcoming exams').getByText('1')).toBeInTheDocument()
  expect(tile('Assignments to submit').getByText('2')).toBeInTheDocument()
  expect(screen.getByText('Wednesday, 16 December 2026 · Next fee due 31 Jan 2027')).toBeInTheDocument()
})

it('shows a dash for attendance before any class was recorded', async () => {
  open({ '/api/dashboard/me': me({ attendance: { totalSessions: 0, present: 0, absent: 0, late: 0, halfDay: 0, attendancePercentage: 0 } }) })
  expect(await tile('Attendance').findByText('—')).toBeInTheDocument()
})

it.each([
  ['2026-12-01', 'Wednesday, 16 December 2026 · Fee overdue since 1 Dec 2026'],
  ['2026-12-16', 'Wednesday, 16 December 2026 · Next fee due 16 Dec 2026'],
  [null, 'Wednesday, 16 December 2026'],
])('with a fee due %s the subtitle is "%s"', async (nextFeeDueDate, text) => {
  open({ '/api/dashboard/me': me({ nextFeeDueDate }) })
  await tile('Fees to pay').findByText('₹18,000.50')
  expect(screen.getByText(text)).toBeInTheDocument()
})

it('lists open assignments that were not submitted, with what is late or due today', async () => {
  open({
    '/api/assignments/me': ok([
      assignment(3, 'Later', '2026-12-20T18:00:00'),
      assignment(1, 'Late one', '2026-12-15T18:00:00'),
      assignment(2, 'Due now', '2026-12-16T23:59:00'),
      assignment(4, 'Handed in', '2026-12-16T23:59:00'),
      assignment(5, 'Closed', '2026-12-10T18:00:00', { status: 'CLOSED' }),
    ]),
    '/api/assignment-submissions/me': ok([{ id: 90, assignmentId: 4 }]),
  })
  const rows = await (await findCard('Assignments to submit')).findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual([
    'Late oneBatch 14 · due 15 Dec, 18:00Overdue',
    'Due nowBatch 14 · due 16 Dec, 23:59Due today',
    'LaterBatch 14 · due 20 Dec, 18:00',
  ])
})

it('never lists submitted work as missing when submissions fail to load', async () => {
  open({
    '/api/assignments/me': ok([assignment(4, 'Handed in', '2026-12-16T23:59:00')]),
    '/api/assignment-submissions/me': fail(500),
  })
  const card = await findCard('Assignments to submit')
  expect(await card.findByText("Couldn't load this.")).toBeInTheDocument()
  expect(card.queryByText('Handed in')).not.toBeInTheDocument()
  expect(tile('Fees to pay').getByText('₹18,000.50')).toBeInTheDocument()
})

it("lists today's classes from batches that are still running", async () => {
  open({
    '/api/timetable/me': ok([
      cls(1),
      cls(2, { batchName: 'Old batch', batchStatus: 'COMPLETED' }),
      cls(3, { dayOfWeek: 'MONDAY' }),
      cls(4, { active: false }),
    ]),
  })
  const rows = await (await findCard("Today's classes")).findAllByRole('listitem')
  expect(rows).toHaveLength(1)
  expect(within(rows[0]).getByText('Java Full Stack · Batch 14')).toBeInTheDocument()
  expect(within(rows[0]).getByText('Rahul Verma · Lab 2')).toBeInTheDocument()
})

it('without an active enrollment, explains the empty page and asks for no lists', async () => {
  const calls = open({ '/api/dashboard/me': me({ activeEnrollments: 0, outstandingFees: 0, nextFeeDueDate: null }) })
  expect(await screen.findByText('No active enrollment')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: "Today's classes" })).not.toBeInTheDocument()
  expect(calls).toEqual(['/api/dashboard/me'])
})

it('shows empty cards when enrolled with nothing planned', async () => {
  open()
  expect(await screen.findByText('No classes today')).toBeInTheDocument()
  expect(await screen.findByText('Nothing to submit')).toBeInTheDocument()
  expect(await screen.findByText('No upcoming exams')).toBeInTheDocument()
})

it('links to the matching pages', async () => {
  open()
  expect((await findCard("Today's classes")).getByRole('link')).toHaveAttribute('href', '/student/timetable')
  expect((await findCard('Assignments to submit')).getByRole('link')).toHaveAttribute('href', '/student/assignments')
  expect((await findCard('Upcoming exams')).getByRole('link')).toHaveAttribute('href', '/student/exams')
})
