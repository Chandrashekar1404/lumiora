import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeCourse, makeEnrollment, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = async (routes: Record<string, Route> = {}, path = '/admin/enrollments') => {
  const calls = stubApi({
    '/api/enrollments': ok(pageOf([makeEnrollment()])),
    '/api/batches/1': ok(makeBatch()),
    '/api/batches?status=ONGOING': ok(pageOf([])),
    '/api/batches': ok(pageOf([makeBatch()])),
    '/api/courses/1': ok(makeCourse()),
    '/api/students': ok(pageOf([{ id: 20, fullName: 'Kiran Das', email: 'kiran@demo.in', phone: '9000011111' }])),
    ...routes,
  })
  renderAt(path, signedIn('ADMIN'))
  await screen.findByText('Meena Rao')
  return calls
}
const dialog = () => within(screen.getByRole('dialog'))
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const pick = async (label: string, option: RegExp) => {
  await userEvent.click(dialog().getByRole('combobox', { name: label }))
  await userEvent.click(await dialog().findByRole('option', { name: option }))
}

it('lists enrollments and sends the filters', async () => {
  const calls = await start({}, '/admin/enrollments?status=ENROLLED&page=2')
  expect(calls).toContain('/api/enrollments?status=ENROLLED&page=1&size=20')
  for (const text of ['meena@demo.in', 'Morning Batch', 'Full Stack Java', '10 Dec 2026', 'Enrolled']) {
    expect(within(screen.getByText('Meena Rao').closest('tr')!).getByText(text)).toBeInTheDocument()
  }
})

it('opened for a batch, it names that batch and can be cleared', async () => {
  const calls = await start({}, '/admin/enrollments?batchId=1')
  expect(calls).toContain('/api/enrollments?batchId=1&page=0&size=20')
  const box = screen.getByRole('combobox', { name: 'Batch' })
  await waitFor(() => expect(box).toHaveValue('Morning Batch'))
  await userEvent.clear(box)
  await waitFor(() => expect(calls).toContain('/api/enrollments?page=0&size=20'))
  expect(screen.getByTestId('where')).toHaveAttribute('data-search', '')
})

it('filters by a batch found by typing', async () => {
  const calls = await start()
  await userEvent.type(screen.getByRole('combobox', { name: 'Batch' }), 'mor')
  await userEvent.click(await screen.findByRole('option', { name: /Morning Batch/ }))
  await waitFor(() => expect(calls).toContain('/api/enrollments?batchId=1&page=0&size=20'))
  expect(calls).toContain('/api/batches?size=20&search=mor')
})

it('enrolls a student with fee, discount and due date', async () => {
  const calls = await start({ 'POST /api/enrollments': ok(makeEnrollment()) })
  await click('Enroll student')
  await pick('Student', /Kiran Das/)
  await pick('Batch', /Morning Batch/)
  await dialog().findByText(/Course fee/)
  fireEvent.change(dialog().getByLabelText('Discount'), { target: { value: '1000' } })
  fireEvent.change(dialog().getByLabelText('Notes'), { target: { value: 'Weekend support' } })
  await press('Enroll student')
  expect(await screen.findByText('Kiran Das is now enrolled in Morning Batch')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/enrollments')).toEqual([{
    studentId: 20, batchId: 1, notes: 'Weekend support', createFeeAccount: true, feeDiscount: 1000, feeDueDate: '2027-01-05',
  }])
  expect(calls.some(c => c.startsWith('/api/students?status=ACTIVE'))).toBe(true)
})

it('needs a student and a batch before sending', async () => {
  await start()
  await click('Enroll student')
  await press('Enroll student')
  expect(dialog().getByLabelText('Student')).toHaveAccessibleDescription('Choose a student from the list')
  expect(dialog().getByLabelText('Batch')).toHaveAccessibleDescription('Choose a batch from the list')
  expect(sentBodies('POST', '/api/enrollments')).toEqual([])
})

it('shows why enrolling was refused and keeps the choices', async () => {
  await start({ 'POST /api/enrollments': refuse(409, 'Student is already enrolled in this batch') })
  await click('Enroll student')
  await pick('Student', /Kiran Das/)
  await pick('Batch', /Morning Batch/)
  await press('Enroll student')
  expect(await dialog().findByRole('alert')).toHaveTextContent('Student is already enrolled in this batch')
  expect(dialog().getByLabelText('Student')).toHaveValue('Kiran Das')
  expect(dialog().getByLabelText('Batch')).toHaveValue('Morning Batch')
})

it('offers actions for enrolled students only', async () => {
  await start({ '/api/enrollments': ok(pageOf([makeEnrollment(), makeEnrollment({ id: 2, studentName: 'Done Student', status: 'COMPLETED' }), makeEnrollment({ id: 3, studentName: 'Gone Student', status: 'DROPPED' })])) })
  expect(screen.getAllByRole('button', { name: /^Change enrollment of/ })).toHaveLength(1)
  const row = (name: string) => within(screen.getByText(name).closest('tr')!)
  expect(row('Done Student').getByText('Completed')).toBeInTheDocument()
  expect(row('Gone Student').getByText('Dropped')).toBeInTheDocument()
})

it.each([
  ['Mark as completed', 'COMPLETED', 'Meena Rao has completed Morning Batch'],
  ['Mark as dropped', 'DROPPED', 'Meena Rao has dropped out of Morning Batch'],
])('%s sends the status after asking', async (action, status, message) => {
  await start({ 'PUT /api/enrollments/1': ok(makeEnrollment()) })
  await click('Change enrollment of Meena Rao')
  await press(action)
  expect(sentBodies('PUT', '/api/enrollments/1')).toEqual([])
  await press(action)
  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/enrollments/1')).toEqual([{ status }])
})

it('cancelling explains what happens to the fee, then refreshes', async () => {
  const calls = await start({ 'DELETE /api/enrollments/1': ok(null) })
  await click('Change enrollment of Meena Rao')
  await press('Cancel enrollment')
  expect(dialog().getByText(/If nothing has been paid, the fee is cancelled too. A fee with payments is kept/)).toBeInTheDocument()
  // Two buttons that both say "Cancel" would be a trap.
  expect(dialog().getByText(/^Meena Rao, Morning Batch\./)).toBeInTheDocument()
  expect(dialog().queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
  expect(dialog().getByRole('button', { name: 'Go back' })).toBeInTheDocument()
  const before = calls.length
  await press('Cancel enrollment')
  expect(await screen.findByText('Cancelled the enrollment of Meena Rao')).toBeInTheDocument()
  await waitFor(() => expect(calls.slice(before).filter(c => c.startsWith('/api/enrollments?'))).not.toHaveLength(0))
})

it('a counselor cannot open the page', async () => {
  stubApi({})
  renderAt('/admin/enrollments', signedIn('COUNSELOR'))
  expect(await screen.findByText(/don't have access/)).toBeInTheDocument()
})
