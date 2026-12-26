import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { saveBlob } from '../../lib/saveBlob'
import { fail, ok, stubApi, type Route } from '../../test/api'
import { makeFee, makePayment } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

vi.mock('../../lib/saveBlob', () => ({ saveBlob: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())

const start = (routes: Record<string, Route> = {}) => {
  const calls = stubApi({
    '/api/students/1/fees': ok([
      makeFee({ id: 1, batchName: 'Old Batch', status: 'CANCELLED', active: false, balanceAmount: 9000, amountPaid: 0, dueDate: '2026-11-01' }),
      makeFee({ id: 2, batchName: 'Paid Batch', status: 'PAID', balanceAmount: 0, dueDate: '2026-12-01' }),
      makeFee({ id: 3, batchName: 'Later Batch', balanceAmount: 1000.5, dueDate: '2027-03-01' }),
      makeFee({ id: 4 }),
    ]),
    '/api/students/1/payments': ok([makePayment()]),
    ...routes,
  })
  renderAt('/student/fees', signedIn('STUDENT'))
  return calls
}
const figures = () => within(screen.getByRole('region', { name: 'Key figures' }))
const fees = () => within(screen.getByRole('region', { name: 'Fees' }))

it('shows what is left to pay and by when', async () => {
  start()
  expect(await figures().findByText('₹31,000.50')).toBeInTheDocument()
  expect(figures().getByText('10 Jan 2027')).toBeInTheDocument()
  const row = within((await fees().findByText('Morning Batch')).closest('tr')!)
  for (const text of ['₹35,000', '₹5,000', '₹30,000', '10 Jan 2027', 'Partly paid']) expect(row.getByText(text)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Pay/ })).not.toBeInTheDocument()
})

it('a cancelled fee is not counted', async () => {
  start({ '/api/students/1/fees': ok([makeFee({ status: 'CANCELLED', active: false, balanceAmount: 9000 }), makeFee({ id: 6, batchName: 'New Batch', status: 'PAID', balanceAmount: 0 })]) })
  expect(await figures().findByText('₹0')).toBeInTheDocument()
  expect(figures().getByText('—')).toBeInTheDocument()
  const rows = fees().getAllByRole('row').map(r => r.textContent)
  expect(rows[1]).toContain('New Batch')
  expect(rows[2]).toContain('Cancelled')
  expect(rows[2]).not.toContain('₹9,000')
})

it('marks an overdue fee', async () => {
  start({ '/api/students/1/fees': ok([makeFee({ overdue: true })]) })
  expect(await fees().findByText('Overdue')).toBeInTheDocument()
})

it('lists payments with receipts', async () => {
  start({ '/api/payments/9/receipt': ok('pdf') })
  await userEvent.click(await screen.findByRole('button', { name: 'Download receipt RCPT-2026-000009' }))
  await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'RCPT-2026-000009.pdf'))
  expect(screen.queryByRole('button', { name: /Edit|Cancel/ })).not.toBeInTheDocument()
})

it('a failed load is not shown as nothing to pay', async () => {
  start({ '/api/students/1/fees': fail(500) })
  expect(await fees().findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(screen.queryByText('₹0')).not.toBeInTheDocument()
  expect(screen.queryByText(/No fees/)).not.toBeInTheDocument()
})
