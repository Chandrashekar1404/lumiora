import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeEnrollment, makeFee, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const late = makeFee({ id: 6, studentName: 'Ravi Teja', overdue: true, dueDate: '2026-12-01', balanceAmount: 1000.5 })

const start = async (routes: Record<string, Route> = {}, path = '/accountant/fees') => {
  const calls = stubApi({
    '/api/fees?': ok(pageOf([makeFee(), late])),
    '/api/fees/5': ok(makeFee()),
    '/api/fees/5/payments': ok([]),
    '/api/batches/1': ok(makeBatch()),
    '/api/batches': ok(pageOf([makeBatch()])),
    '/api/enrollments?batchId=1': ok(pageOf([
      makeEnrollment({ id: 1, feeAccountId: 5 }),
      makeEnrollment({ id: 2, feeAccountId: null, studentName: 'Kiran Das', studentEmail: 'kiran@demo.in' }),
      makeEnrollment({ id: 3, feeAccountId: null, studentName: 'Gone Away', status: 'DROPPED' }),
    ])),
    ...routes,
  })
  renderAt(path, signedIn(path.startsWith('/admin') ? 'ADMIN' : 'ACCOUNTANT'))
  await screen.findAllByText('Meena Rao')
  return calls
}
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const row = (name: string) => within(screen.getByText(name).closest('tr')!)
const feePage = (extra = {}, routes: Record<string, Route> = {}) => start({ '/api/fees/5': ok(makeFee(extra)), '/api/fees/5/payments': ok([]), ...routes }, '/admin/fees/5')

it('lists fees and finds them by student, batch, status and overdue', async () => {
  const calls = await start({}, '/accountant/fees?batchId=1&status=PAID')
  expect(calls).toContain('/api/fees?batchId=1&status=PAID&page=0&size=20')
  for (const text of ['meena@demo.in', 'Morning Batch', '₹35,000', '₹5,000 paid', '₹30,000', '10 Jan 2027', 'Partly paid']) expect(row('Meena Rao').getByText(text)).toBeInTheDocument()
  for (const text of ['₹1,000.50', 'Overdue']) expect(row('Ravi Teja').getByText(text)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'OVERDUE' } })
  await waitFor(() => expect(calls).toContain('/api/fees?batchId=1&overdue=true&page=0&size=20'))
  fireEvent.change(screen.getByLabelText('Search fees'), { target: { value: 'meena rao' } })
  await waitFor(() => expect(calls).toContain('/api/fees?search=meena+rao&batchId=1&overdue=true&page=0&size=20'))
})

it('a name opens the fee with its amounts', async () => {
  await start()
  await userEvent.click(screen.getByRole('link', { name: 'Meena Rao' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Meena Rao' })).toBeInTheDocument()
  const fee = within(screen.getByRole('region', { name: 'Fee' }))
  expect(fee.getByText('After discount')).toBeInTheDocument()
  for (const text of ['₹36,000', '₹1,000', '₹35,000', '₹5,000', '₹30,000', '10 Jan 2027']) expect(fee.getByText(text)).toBeInTheDocument()
})

it('adds a fee only for students without one', async () => {
  await start({ 'POST /api/fees': ok(makeFee()) })
  await click('Add fee')
  await userEvent.click(dialog().getByRole('combobox', { name: 'Batch' }))
  await userEvent.click(await dialog().findByRole('option', { name: /Morning Batch/ }))
  await dialog().findByRole('option', { name: 'Kiran Das (kiran@demo.in)' })
  expect(dialog().queryByRole('option', { name: /Meena Rao|Gone Away/ })).not.toBeInTheDocument()
  await press('Add fee')
  expect(field('Student')).toHaveAccessibleDescription('Student is required')
  expect(field('Total')).toHaveAccessibleDescription('Enter an amount such as 35000')
  put('Student', '2')
  put('Total', '20000.50')
  put('Discount', '30000')
  await press('Add fee')
  expect(field('Discount')).toHaveAccessibleDescription('The discount cannot be more than the total')
  put('Discount', '500')
  put('Due date', '2027-02-01')
  await press('Add fee')
  expect(await screen.findByText('Added a fee for Kiran Das')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/fees')).toEqual([{ enrollmentId: 2, totalAmount: 20000.5, discountAmount: 500, dueDate: '2027-02-01' }])
})

it('says when everyone in the batch has a fee', async () => {
  await start({ '/api/enrollments?batchId=1': ok(pageOf([makeEnrollment()])) })
  await click('Add fee')
  await userEvent.click(dialog().getByRole('combobox', { name: 'Batch' }))
  await userEvent.click(await dialog().findByRole('option', { name: /Morning Batch/ }))
  expect(await dialog().findByText('Everyone in this batch has a fee.')).toBeInTheDocument()
})

it('edit sends only what changed and refuses less than what is paid', async () => {
  await feePage({}, { 'PUT /api/fees/5': ok(makeFee()) })
  await click('Edit fee')
  put('Total', '5500')
  await press('Save changes')
  expect(field('Total')).toHaveAccessibleDescription('₹5,000 is already paid')
  put('Total', '40000')
  await press('Save changes')
  expect(await screen.findByText('Saved the fee of Meena Rao')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/fees/5')).toEqual([{ totalAmount: 40000 }])
})

it('emptying the due date is refused', async () => {
  await feePage()
  await click('Edit fee')
  put('Due date', '')
  await press('Save changes')
  expect(field('Due date')).toHaveAccessibleDescription('A due date can be changed but not removed')
})

it('cancel is offered only when nothing is paid', async () => {
  await feePage()
  await screen.findByRole('button', { name: 'Edit fee' })
  expect(screen.queryByRole('button', { name: 'Cancel fee' })).not.toBeInTheDocument()
})

it('cancels an unpaid fee', async () => {
  await feePage({ amountPaid: 0, status: 'PENDING' }, { 'DELETE /api/fees/5': ok(null) })
  await click('Cancel fee')
  await press('Cancel fee')
  expect(await screen.findByText('Cancelled the fee of Meena Rao')).toBeInTheDocument()
})

it('a cancelled fee can be charged again', async () => {
  await feePage({ amountPaid: 0, status: 'CANCELLED', active: false }, { 'POST /api/fees': ok(makeFee()) })
  await click('Charge again')
  expect(screen.queryByRole('button', { name: 'Edit fee' })).not.toBeInTheDocument()
  expect(field('Total')).toHaveValue('36000')
  expect(field('Due date')).toHaveValue('')
  put('Due date', '2027-03-01')
  await press('Charge again')
  await waitFor(() => expect(sentBodies('POST', '/api/fees')).toEqual([{ enrollmentId: 1, totalAmount: 36000, discountAmount: 1000, dueDate: '2027-03-01' }]))
})

it('an unknown fee shows the not-found page, a failed one can be tried again', async () => {
  stubApi({ '/api/fees/77': refuse(404, 'Fee account not found with id: 77'), '/api/fees/78': refuse(500, 'Broken') })
  const { unmount } = renderAt('/admin/fees/77', signedIn('ADMIN'))
  expect(await screen.findByText('Page not found')).toBeInTheDocument()
  unmount()
  renderAt('/admin/fees/78', signedIn('ADMIN'))
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
})
