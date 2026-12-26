import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AttendanceStatus, Role } from '../../api/types'
import { fail, ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 23, 30))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const running = makeBatch({ status: 'ONGOING', startDate: '2026-12-01' })
const row = (studentId: number, studentName: string, status: AttendanceStatus | null = null, remarks: string | null = null) => ({
  studentId, studentName, studentEmail: `s${studentId}@demo.in`, attendanceId: status ? studentId : null, status, remarks,
})
const SHEET = '/api/attendance/batch/1/sheet'

const start = async (routes: Record<string, Route> = {}, query = '?batchId=1', role: Role = 'TRAINER') => {
  const calls = stubApi({
    '/api/batches?status=ONGOING': ok(pageOf([running, makeBatch({ id: 3, name: 'Second Batch', status: 'ONGOING', startDate: '2026-12-01' })])),
    '/api/batches?status=UPCOMING': ok(pageOf([makeBatch({ id: 2, name: 'New Batch' })])),
    [SHEET]: ok([row(30, 'Anil Rao'), row(31, 'Bina Das', 'LATE', 'Bus'), row(32, 'Chitra Nair')]),
    '/api/attendance/batch/3/sheet': ok([row(40, 'Other Student')]),
    ...routes,
  })
  renderAt(`/${role.toLowerCase()}/attendance${query}`, signedIn(role))
  await screen.findByRole('heading', { level: 1, name: 'Attendance' })
  return calls
}
const student = async (name: string) => within(await screen.findByRole('group', { name }))
const mark = async (name: string, status: string) => userEvent.click((await student(name)).getByRole('radio', { name: status }))
const save = () => screen.getByRole('button', { name: 'Save attendance' })
const setDay = (value: string) => fireEvent.change(screen.getByLabelText('Day'), { target: { value } })
const dialog = () => within(screen.getByRole('dialog'))

it('loads the sheet of the batch and day in the URL', async () => {
  const calls = await start({}, '?batchId=1&date=2026-12-10')
  expect((await student('Bina Das')).getByRole('radio', { name: 'Late' })).toBeChecked()
  expect((await student('Bina Das')).getByLabelText('Remark')).toHaveValue('Bus')
  expect(calls).toContain(`${SHEET}?date=2026-12-10`)
  expect(screen.getByRole('region', { name: 'Thursday, 10 December 2026' })).toBeInTheDocument()
  expect(screen.getByText('1 late · 2 not marked')).toBeInTheDocument()
  expect(save()).toBeDisabled()
})

it('starts with today, the local day, late in the evening', async () => {
  const calls = await start()
  await student('Anil Rao')
  expect(calls).toContain(`${SHEET}?date=2026-12-16`)
  expect(screen.getByLabelText('Day')).toHaveAttribute('max', '2026-12-16')
  expect(screen.getByLabelText('Day')).toHaveAttribute('min', '2026-12-01')
})

it('starts with the last day of a batch that is over by its dates', async () => {
  const calls = await start({ '/api/batches?status=ONGOING': ok(pageOf([makeBatch({ status: 'ONGOING', startDate: '2026-11-01', endDate: '2026-12-12' })])) })
  await student('Anil Rao')
  expect(calls).toContain(`${SHEET}?date=2026-12-12`)
})

it('ignores a day outside the batch and says which days are allowed', async () => {
  const calls = await start({}, '?batchId=1&date=2026-12-17')
  await student('Anil Rao')
  expect(calls).toContain(`${SHEET}?date=2026-12-16`)
  setDay('2026-11-30')
  expect(screen.getByLabelText('Day')).toHaveAccessibleDescription('Choose a day from 1 Dec 2026 to 16 Dec 2026')
  expect(calls.some(c => c.includes('2026-11-30'))).toBe(false)
})

it('marks the rest present without changing earlier choices', async () => {
  await start()
  await mark('Anil Rao', 'Absent')
  await userEvent.click(screen.getByRole('button', { name: 'Mark the rest present' }))
  expect((await student('Anil Rao')).getByRole('radio', { name: 'Absent' })).toBeChecked()
  expect((await student('Bina Das')).getByRole('radio', { name: 'Late' })).toBeChecked()
  expect((await student('Chitra Nair')).getByRole('radio', { name: 'Present' })).toBeChecked()
  expect(screen.getByText('1 present · 1 absent · 1 late')).toBeInTheDocument()
})

it('sends only changed rows, each with its remark', async () => {
  await start({
    'POST /api/attendance/bulk': ok([
      { studentId: 30, status: 'ABSENT', remarks: 'Sick', id: 9 }, { studentId: 31, status: 'PRESENT', remarks: 'Bus', id: 31 },
    ]),
  })
  expect((await student('Anil Rao')).getByLabelText('Remark')).toBeDisabled()
  await mark('Anil Rao', 'Absent')
  await userEvent.type((await student('Anil Rao')).getByLabelText('Remark'), 'Sick ')
  await mark('Bina Das', 'Present')
  await userEvent.click(save())
  expect(await screen.findByText('Saved attendance of 2 students')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/attendance/bulk')).toEqual([{
    batchId: 1, attendanceDate: '2026-12-16',
    records: [{ studentId: 30, status: 'ABSENT', remarks: 'Sick' }, { studentId: 31, status: 'PRESENT', remarks: 'Bus' }],
  }])
})

it('a choice changed back is nothing to save', async () => {
  await start()
  await mark('Bina Das', 'Present')
  expect(save()).toBeEnabled()
  await mark('Bina Das', 'Late')
  expect(save()).toBeDisabled()
})

it('asks before a date change drops unsaved marks; Keep editing stays on the day', async () => {
  const calls = await start()
  await mark('Anil Rao', 'Present')
  setDay('2026-12-15')
  expect(dialog().getByText('Discard unsaved marks?')).toBeInTheDocument()
  await userEvent.click(dialog().getByRole('button', { name: 'Keep editing' }))
  expect(screen.getByLabelText('Day')).toHaveValue('2026-12-16')
  expect((await student('Anil Rao')).getByRole('radio', { name: 'Present' })).toBeChecked()
  expect(calls.some(c => c.includes('2026-12-15'))).toBe(false)

  setDay('2026-12-15')
  await userEvent.click(dialog().getByRole('button', { name: 'Discard' }))
  await waitFor(() => expect(calls).toContain(`${SHEET}?date=2026-12-15`))
  expect((await student('Anil Rao')).getByRole('radio', { name: 'Present' })).not.toBeChecked()
})

it('asks before another batch or another page drops unsaved marks', async () => {
  await start()
  await mark('Anil Rao', 'Present')
  fireEvent.change(screen.getByLabelText('Batch'), { target: { value: '3' } })
  await userEvent.click(dialog().getByRole('button', { name: 'Keep editing' }))
  expect(screen.getByLabelText('Batch')).toHaveDisplayValue('Morning Batch')
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Dashboard' }))
  expect(screen.getByTestId('where')).toHaveTextContent('/trainer/attendance')
  await userEvent.click(dialog().getByRole('button', { name: 'Discard' }))
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/trainer'))
})

it('changes batch without a question when nothing is unsaved', async () => {
  await start()
  await student('Anil Rao')
  fireEvent.change(screen.getByLabelText('Batch'), { target: { value: '3' } })
  expect(await screen.findByRole('group', { name: 'Other Student' })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('says when a batch has not started yet, and when nobody is enrolled', async () => {
  const calls = await start({ [SHEET]: ok([]) }, '?batchId=2')
  expect(await screen.findByText('New Batch starts on 5 Jan 2027')).toBeInTheDocument()
  expect(calls.some(c => c.includes('/sheet'))).toBe(false)
  fireEvent.change(screen.getByLabelText('Batch'), { target: { value: '1' } })
  expect(await screen.findByText('Nobody is enrolled in this batch')).toBeInTheDocument()
})

it('asks for a batch first, and says when there is none', async () => {
  await start({}, '')
  expect(await screen.findByText('Choose a batch to mark attendance')).toBeInTheDocument()
})

it('says when a trainer has no batches', async () => {
  await start({ '/api/batches': ok(pageOf([])), '/api/batches?status=ONGOING': ok(pageOf([])), '/api/batches?status=UPCOMING': ok(pageOf([])) }, '')
  expect(await screen.findByText('No upcoming or ongoing batches')).toBeInTheDocument()
})

it('a refusal keeps the marks', async () => {
  await start({ 'POST /api/attendance/bulk': refuse(400, 'Student 30 is not enrolled in this batch') }, '?batchId=1', 'ADMIN')
  await mark('Anil Rao', 'Half day')
  await userEvent.click(save())
  expect(await screen.findByRole('alert')).toHaveTextContent('Student 30 is not enrolled in this batch')
  expect((await student('Anil Rao')).getByRole('radio', { name: 'Half day' })).toBeChecked()
  expect(save()).toBeEnabled()
})

it('offers another try when the sheet fails to load', async () => {
  await start({ [SHEET]: fail() })
  expect(await screen.findByText("Couldn't load this.")).toBeInTheDocument()
})
