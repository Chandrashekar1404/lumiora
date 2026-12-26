import { screen, within } from '@testing-library/react'
import { ok, stubApi } from '../../test/api'
import { makeAttendance, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const summary = { totalSessions: 40, present: 30, absent: 6, late: 3, halfDay: 1, attendancePercentage: 83.75 }
const tile = async (label: string) => within((await within(screen.getByRole('region', { name: 'Key figures' })).findByText(label)).parentElement!)

it('a student sees their percentage and record', async () => {
  const calls = stubApi({
    '/api/students/1/attendance': ok(pageOf([makeAttendance({ status: 'ABSENT', remarks: 'No message' }), makeAttendance({ id: 2, attendanceDate: '2026-12-14' })])),
    '/api/students/1/attendance/summary': ok(summary),
  })
  renderAt('/student/attendance', signedIn('STUDENT'))
  expect(await (await tile('Attendance')).findByText('83.8%')).toBeInTheDocument()
  expect((await tile('Absent')).getByText('6')).toBeInTheDocument()
  expect((await tile('Late or half day')).getByText('4')).toBeInTheDocument()
  const row = within((await screen.findByText('15 Dec 2026')).closest('tr')!)
  for (const text of ['Morning Batch', 'Absent', 'No message']) expect(row.getByText(text)).toBeInTheDocument()
  expect(calls).toContain('/api/students/1/attendance?page=0&size=20')
})

it('shows a dash, never 0%, without records', async () => {
  stubApi({
    '/api/students/1/attendance': ok(pageOf([])),
    '/api/students/1/attendance/summary': ok({ totalSessions: 0, present: 0, absent: 0, late: 0, halfDay: 0, attendancePercentage: 0 }),
  })
  renderAt('/student/attendance', signedIn('STUDENT'))
  expect(await (await tile('Attendance')).findByText('—')).toBeInTheDocument()
  expect(await screen.findByText('No attendance recorded yet')).toBeInTheDocument()
})
