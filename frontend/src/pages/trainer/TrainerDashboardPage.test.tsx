import { screen, within } from '@testing-library/react'
import type { TrainerDashboard } from '../../api/types'
import { fail, ok, stubApi, type Reply } from '../../test/api'
import { renderAt, signedIn } from '../../test/renderApp'

const trainer: TrainerDashboard = {
  activeBatches: 2, students: 34, upcomingExams: 1, submissionsToGrade: 7,
  todaysClasses: [
    { batchId: 1, batchName: 'Batch 14', startTime: '09:30:00', endTime: '11:00:00', room: 'Lab 2', topic: 'Streams' },
    { batchId: 2, batchName: 'Batch 3', startTime: '14:00:00', endTime: '15:30:00', room: null, topic: null },
  ],
  attendancePendingToday: [{ batchId: 1, batchName: 'Batch 14' }],
}

const exam = (id: number, name: string, examDate: string, extra: object = {}) => ({
  id, name, examDate, status: 'SCHEDULED', active: true, batchName: 'Batch 14', ...extra,
})

const me = (extra: Partial<TrainerDashboard> = {}) =>
  ok({ role: 'TRAINER', unreadNotifications: 0, trainer: { ...trainer, ...extra } })

function open(overrides: Record<string, Reply> = {}) {
  stubApi({ '/api/dashboard/me': me(), '/api/exams/me': ok([]), ...overrides })
  renderAt('/trainer', signedIn('TRAINER'))
}

const kpis = () => within(screen.getByRole('region', { name: 'Key figures' }))
const tile = (label: string) => within(kpis().getByText(label).parentElement!)
const card = (name: string) => within(screen.getByRole('region', { name }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('shows the key figures and how many batches need attendance', async () => {
  open()
  expect(await tile('Open batches').findByText('2')).toBeInTheDocument()
  expect(tile('Students').getByText('34')).toBeInTheDocument()
  expect(tile('Upcoming exams').getByText('1')).toBeInTheDocument()
  expect(tile('Submissions to grade').getByText('7')).toBeInTheDocument()
  expect(screen.getByText('Wednesday, 16 December 2026 · 1 batch needs attendance')).toBeInTheDocument()
})

it("lists today's classes with topic, room and status", async () => {
  open()
  const rows = await card("Today's classes").findAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(within(rows[0]).getByText('Streams · Lab 2')).toBeInTheDocument()
  expect(within(rows[0]).getByText('In progress')).toBeInTheDocument()
  expect(within(rows[1]).getByText('No room')).toBeInTheDocument()
  expect(card("Today's classes").getByText('2 sessions')).toBeInTheDocument()
})

it('lists the batches whose attendance is missing', async () => {
  open()
  expect(await card('Attendance to mark').findByText('Batch 14')).toBeInTheDocument()
  expect(card('Attendance to mark').getByRole('link', { name: 'Mark attendance of Batch 14' })).toHaveAttribute('href', '/trainer/attendance?batchId=1')
})

it('says attendance is up to date when nothing is missing', async () => {
  open({ '/api/dashboard/me': me({ attendancePendingToday: [] }) })
  expect(await card('Attendance to mark').findByText('Attendance is up to date')).toBeInTheDocument()
  expect(screen.getByText('Wednesday, 16 December 2026')).toBeInTheDocument()
})

it('says how many batches are missing when the list is cut at 5', async () => {
  const many = Array.from({ length: 7 }, (_, i) => ({ batchId: i, batchName: `Batch ${i}` }))
  open({ '/api/dashboard/me': me({ attendancePendingToday: many }) })
  expect(await card('Attendance to mark').findAllByRole('listitem')).toHaveLength(5)
  expect(screen.getByText('Wednesday, 16 December 2026 · 7 batches need attendance')).toBeInTheDocument()
})

it('lists only scheduled exams from today on, soonest first', async () => {
  open({
    '/api/exams/me': ok([
      exam(1, 'Past', '2026-12-15'),
      exam(2, 'Later', '2026-12-20'),
      exam(3, 'Cancelled', '2026-12-17', { status: 'CANCELLED' }),
      exam(4, 'Sooner', '2026-12-18'),
      exam(5, 'Removed', '2026-12-18', { active: false }),
    ]),
  })
  const rows = await card('Upcoming exams').findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual(['SoonerBatch 1418 Dec 2026', 'LaterBatch 1420 Dec 2026'])
})

it('counts an exam held today as upcoming', async () => {
  open({ '/api/exams/me': ok([exam(1, 'Today', '2026-12-16')]) })
  expect(await card('Upcoming exams').findByText('Today')).toBeInTheDocument()
})

it('a failing exams call breaks only its own card', async () => {
  open({ '/api/exams/me': fail(500) })
  expect(await card('Upcoming exams').findByText("Couldn't load this.")).toBeInTheDocument()
  expect(tile('Students').getByText('34')).toBeInTheDocument()
})

it('a new trainer sees empty cards', async () => {
  open({
    '/api/dashboard/me': me({
      activeBatches: 0, students: 0, upcomingExams: 0, submissionsToGrade: 0, todaysClasses: [], attendancePendingToday: [],
    }),
  })
  expect(await screen.findByText('No classes today')).toBeInTheDocument()
  expect(await screen.findByText('No upcoming exams')).toBeInTheDocument()
})

it('links to the matching pages', async () => {
  open()
  expect(await card("Today's classes").findByRole('link')).toHaveAttribute('href', '/trainer/timetable')
  expect(card('Attendance to mark').getByRole('link', { name: 'Attendance' })).toHaveAttribute('href', '/trainer/attendance')
  expect(card('Upcoming exams').getByRole('link')).toHaveAttribute('href', '/trainer/exams')
})
