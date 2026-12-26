import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { ok, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeExam, makeResult, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 23, 30))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = async (routes: Record<string, Route> = {}, role: Role = 'ADMIN', query = '') => {
  stubApi({
    '/api/exams': ok([makeExam()]),
    '/api/results/exam/1': ok([]),
    '/api/batches?status=UPCOMING': ok(pageOf([makeBatch({ id: 2, name: 'Evening Batch' })])),
    '/api/batches?status=ONGOING': ok(pageOf([makeBatch({ status: 'ONGOING' })])),
    ...routes,
  })
  renderAt(`/${role.toLowerCase()}/exams${query}`, signedIn(role))
  await waitFor(() => expect(screen.getAllByRole('row').length).toBeGreaterThan(1))
}
const names = () => screen.getAllByRole('row').slice(1).map(r => r.querySelector('td div div')!.textContent)
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

const four = [
  makeExam({ id: 1, name: 'Old', examDate: '2026-11-01', status: 'COMPLETED' }),
  makeExam({ id: 2, name: 'Later', examDate: '2026-12-30', batchName: 'Evening Batch' }),
  makeExam({ id: 3, name: 'Recent', examDate: '2026-12-15', status: 'COMPLETED' }),
  makeExam({ id: 4, name: 'Today', examDate: '2026-12-16' }),
]

it('lists upcoming exams first, then past ones', async () => {
  await start({ '/api/exams': ok(four) })
  await waitFor(() => expect(names()).toEqual(['Today', 'Later', 'Recent', 'Old']))
  const row = within(screen.getByText('Later').closest('tr')!)
  for (const text of ['Evening Batch', '30 Dec 2026', '100', 'Scheduled']) expect(row.getByText(text)).toBeInTheDocument()
  expect(row.getByRole('link', { name: 'Results of Later' })).toHaveAttribute('href', '/admin/exams/2/results')
})

it('filters by text and status', async () => {
  await start({ '/api/exams': ok(four) }, 'ADMIN', '?search=evening')
  await waitFor(() => expect(names()).toEqual(['Later']))
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'COMPLETED' } })
  expect(await screen.findByText('No exams match these filters')).toBeInTheDocument()
  await click('Clear filters')
  await waitFor(() => expect(names()).toHaveLength(4))
})

it('schedules an exam with maximum marks as a number', async () => {
  await start({ 'POST /api/exams': ok(makeExam()) })
  await click('Add exam')
  await dialog().findByRole('option', { name: 'Evening Batch' })
  await press('Add exam')
  expect(field('Name')).toHaveAccessibleDescription('Exam name is required')
  put('Batch', '2')
  put('Name', 'Final')
  put('Date', '2026-12-01')
  put('Maximum marks', '0')
  await press('Add exam')
  expect(field('Maximum marks')).toHaveAccessibleDescription('Enter a number above 0')
  put('Maximum marks', '50')
  await press('Add exam')
  expect(await screen.findByText('Added Final')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/exams')).toEqual([{ organizationId: 1, batchId: 2, name: 'Final', examDate: '2026-12-01', maxMarks: 50 }])
})

it('locks batch and maximum marks once results exist', async () => {
  await start({ '/api/results/exam/1': ok([makeResult()]) })
  await click('Edit Midterm')
  await waitFor(() => expect(field('Maximum marks')).toHaveAccessibleDescription('Fixed, because results have been entered.'))
  expect(field('Maximum marks')).toBeDisabled()
  expect(field('Batch')).toBeDisabled()
  expect(field('Name')).toBeEnabled()
})

it('edit sends only what changed', async () => {
  await start({ 'PUT /api/exams/1': ok(makeExam()), '/api/exams': ok([makeExam({ description: 'Old text' })]) })
  await click('Edit Midterm')
  await waitFor(() => expect(field('Maximum marks')).toBeEnabled())
  put('Maximum marks', '80')
  put('Status', 'COMPLETED')
  put('Description', '')
  await press('Save changes')
  expect(await screen.findByText('Saved changes to Midterm')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/exams/1')).toEqual([{ maxMarks: 80, status: 'COMPLETED', description: '' }])
})

it('deactivates an exam and activates it again', async () => {
  await start({
    '/api/exams': ok([makeExam(), makeExam({ id: 2, name: 'Off', active: false })]),
    'DELETE /api/exams/1': ok(null), 'PUT /api/exams/2': ok(makeExam()),
  })
  expect(within((await screen.findByText('Off')).closest('tr')!).getByText('Inactive')).toBeInTheDocument()
  await click('Deactivate Midterm')
  await press('Deactivate')
  expect(await screen.findByText('Deactivated Midterm')).toBeInTheDocument()
  await click('Activate Off')
  await press('Activate')
  await screen.findByText('Activated Off')
  expect(sentBodies('PUT', '/api/exams/2')).toEqual([{ active: true }])
})

it('a trainer sees results links but no add, edit or deactivate', async () => {
  await start({ '/api/exams': ok([makeExam(), makeExam({ id: 2, name: 'Off', active: false })]) }, 'TRAINER')
  expect(await screen.findByRole('link', { name: 'Results of Midterm' })).toHaveAttribute('href', '/trainer/exams/1/results')
  expect(screen.queryByRole('button', { name: /Add|Edit|ctivate/ })).not.toBeInTheDocument()
  expect(screen.queryByText('Off')).not.toBeInTheDocument()
})

it('a student sees upcoming exams and results with grade', async () => {
  await start({
    '/api/exams': ok([...four, makeExam({ id: 5, name: 'Called off', examDate: '2026-12-18', status: 'CANCELLED' })]),
    '/api/results/me': ok([makeResult({ remarks: 'Good work' })]),
  }, 'STUDENT')
  const upcoming = within(await screen.findByRole('region', { name: 'Upcoming exams' }))
  expect(await upcoming.findByText('Today')).toBeInTheDocument()
  expect(upcoming.getByText('Later')).toBeInTheDocument()
  expect(upcoming.queryByText('Old')).not.toBeInTheDocument()
  expect(within(upcoming.getByText('Called off').closest('tr')!).getByText('Cancelled')).toBeInTheDocument()
  const results = within(screen.getByRole('region', { name: 'Results' }))
  const row = within((await results.findByText('Midterm')).closest('tr')!)
  for (const text of ['72.5 of 100', '72.5%', 'B', 'Good work', '10 Dec 2026']) expect(row.getByText(text)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Results of/ })).not.toBeInTheDocument()
})

it('an exam that already has a result is no longer upcoming', async () => {
  await start({ '/api/exams': ok([makeExam({ id: 7, name: 'Marked today', examDate: '2099-01-01' }), makeExam({ id: 8, name: 'Later', examDate: '2099-01-02' })]), '/api/results/me': ok([makeResult({ examId: 7, examName: 'Marked today' })]) }, 'STUDENT')
  const results = within(await screen.findByRole('region', { name: 'Results' }))
  await results.findByText('Marked today')
  const upcoming = within(screen.getByRole('region', { name: 'Upcoming exams' }))
  expect(await upcoming.findByText('Later')).toBeInTheDocument()
  expect(upcoming.queryByText('Marked today')).not.toBeInTheDocument()
})
