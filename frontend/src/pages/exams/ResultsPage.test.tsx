import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeExam, makeResult } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const row = (studentId: number, studentName: string) => ({ studentId, studentName, studentEmail: `s${studentId}@demo.in`, attendanceId: null, status: null, remarks: null })
const POST = '/api/results/exam/1'

const start = async (routes: Record<string, Route> = {}, role: Role = 'TRAINER') => {
  stubApi({
    '/api/exams': ok([makeExam({ examDate: '2026-12-10' })]),
    '/api/attendance/batch/1/sheet': ok([row(30, 'Anil Rao'), row(31, 'Bina Das'), row(32, 'Chitra Nair')]),
    '/api/results/exam/1': ok([makeResult(), makeResult({ id: 9, studentId: 50, studentName: 'Left Earlier', marks: 40, percentage: 40, grade: 'F' })]),
    ...routes,
  })
  renderAt(`/${role.toLowerCase()}/exams/1/results`, signedIn(role))
  await screen.findByRole('heading', { level: 1, name: 'Results of Midterm' })
}
const student = async (name: string) => within(await screen.findByRole('group', { name }))
const marks = async (name: string) => (await student(name)).getByLabelText('Marks')
const type = async (name: string, value: string) => {
  const input = await marks(name)
  await userEvent.clear(input)
  if (value) await userEvent.type(input, value)
}
const save = () => screen.getByRole('button', { name: 'Save results' })
const dialog = () => within(screen.getByRole('dialog'))

it('lists enrolled students and earlier results together, each once', async () => {
  await start()
  await student('Anil Rao')
  expect(screen.getAllByRole('group').map(g => g.getAttribute('aria-label') ?? g.querySelector('legend')!.textContent)).toEqual(['Anil Rao', 'Bina Das', 'Chitra Nair', 'Left Earlier'])
  expect(await marks('Anil Rao')).toHaveValue('72.5')
  expect((await student('Anil Rao')).getByText('72.5% · B')).toBeInTheDocument()
  expect(await marks('Bina Das')).toHaveValue('')
  expect(screen.getByText('2 of 4 students have results')).toBeInTheDocument()
  expect(save()).toBeDisabled()
})

it('creates, updates and leaves unchanged rows alone', async () => {
  await start({ [`POST ${POST}`]: ok(makeResult({ id: 10, studentId: 31, marks: 80 })), 'PUT /api/results/1': ok(makeResult({ marks: 75 })) })
  await type('Bina Das', '80')
  await userEvent.type((await student('Bina Das')).getByLabelText('Remark'), 'Well done')
  await type('Anil Rao', '75')
  await type('Left Earlier', '40.0')
  await userEvent.click(save())
  expect(await screen.findByText('Saved 2 results')).toBeInTheDocument()
  expect(sentBodies('POST', POST)).toEqual([{ studentId: 31, marks: 80, remarks: 'Well done' }])
  expect(sentBodies('PUT', '/api/results/1')).toEqual([{ marks: 75, remarks: '', active: true }])
  expect(sentBodies('PUT', '/api/results/9')).toEqual([])
})

it('one refused row keeps the others saved, and saving again sends only that row', async () => {
  let refused = true
  await start({
    '/api/results/exam/1': ok([]),
    [`POST ${POST}`]: () => {
      const bodies = sentBodies('POST', POST) as { studentId: number; marks: number }[]
      const { studentId, marks } = bodies[bodies.length - 1]
      return studentId === 31 && refused ? refuse(400, 'Student is not active') : ok(makeResult({ id: studentId, studentId, marks }))
    },
  })
  await type('Anil Rao', '10')
  await type('Bina Das', '20')
  await type('Chitra Nair', '30')
  await userEvent.click(save())
  expect(await screen.findByText('2 saved, 1 not saved')).toBeInTheDocument()
  expect(await marks('Bina Das')).toHaveAccessibleDescription('Student is not active')
  expect(await marks('Bina Das')).toHaveValue('20')
  refused = false
  await userEvent.click(save())
  expect(await screen.findByText('Saved 1 result')).toBeInTheDocument()
  expect((sentBodies('POST', POST) as { studentId: number }[]).map(b => b.studentId)).toEqual([30, 31, 32, 31])
})

it('refuses marks above the maximum before sending anything', async () => {
  await start()
  await type('Bina Das', '50')
  await type('Chitra Nair', '100.5')
  await userEvent.click(save())
  expect(await marks('Chitra Nair')).toHaveAccessibleDescription('The maximum is 100')
  expect(await marks('Chitra Nair')).toHaveFocus()
  expect(sentBodies('POST', POST)).toEqual([])
})

it('a remark alone is not a result', async () => {
  await start()
  await userEvent.type((await student('Bina Das')).getByLabelText('Remark'), 'Absent')
  await userEvent.click(save())
  expect(await marks('Bina Das')).toHaveAccessibleDescription('Enter marks such as 72 or 72.5')
})

it('marks for a removed result are sent as an update that makes it active', async () => {
  await start({ '/api/results/exam/1': ok([makeResult({ active: false })]), 'PUT /api/results/1': ok(makeResult({ marks: 60 })) })
  expect(await marks('Anil Rao')).toHaveValue('')
  await type('Anil Rao', '60')
  await userEvent.click(save())
  await screen.findByText('Saved 1 result')
  expect(sentBodies('PUT', '/api/results/1')).toEqual([{ marks: 60, remarks: '', active: true }])
  expect(sentBodies('POST', POST)).toEqual([])
})

it('emptying marks asks, then removes the result', async () => {
  await start({ 'DELETE /api/results/1': ok(null) })
  await type('Anil Rao', '')
  await userEvent.click(save())
  expect(dialog().getByText('Remove 1 result?')).toBeInTheDocument()
  await userEvent.click(dialog().getByRole('button', { name: 'Go back' }))
  expect(sentBodies('DELETE', '/api/results/1')).toHaveLength(0)
  await userEvent.click(save())
  await userEvent.click(dialog().getByRole('button', { name: 'Remove and save' }))
  expect(await screen.findByText('Saved 1 result')).toBeInTheDocument()
  expect(sentBodies('DELETE', '/api/results/1')).toHaveLength(1)
})

it('asks before a link drops unsaved marks', async () => {
  await start()
  await type('Bina Das', '5')
  await userEvent.click(screen.getByRole('link', { name: 'All exams' }))
  expect(dialog().getByText('Discard unsaved marks?')).toBeInTheDocument()
  expect(screen.getByTestId('where')).toHaveTextContent('/trainer/exams/1/results')
})

it.each([
  [{ status: 'CANCELLED' }, 'This exam was cancelled, so its results are fixed.'],
  [{ active: false }, 'This exam is inactive, so its results are fixed.'],
] as const)('an exam with %j is read-only', async (extra, reason) => {
  await start({ '/api/exams': ok([makeExam(extra)]) }, 'ADMIN')
  expect(await screen.findByText(reason)).toBeInTheDocument()
  expect(await marks('Anil Rao')).toBeDisabled()
  expect(screen.queryByRole('button', { name: 'Save results' })).not.toBeInTheDocument()
})

it('says when nobody is enrolled and nothing was entered', async () => {
  await start({ '/api/attendance/batch/1/sheet': ok([]), '/api/results/exam/1': ok([]) })
  expect(await screen.findByText('Nobody is enrolled in this batch')).toBeInTheDocument()
})

it('an unknown exam is not found', async () => {
  stubApi({ '/api/exams': ok([]) })
  renderAt('/trainer/exams/99/results', signedIn('TRAINER'))
  await waitFor(() => expect(screen.getByText('Page not found')).toBeInTheDocument())
})
