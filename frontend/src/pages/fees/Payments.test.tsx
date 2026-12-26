import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fail, ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeFee, makePayment, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'
import { saveBlob } from '../../lib/saveBlob'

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

const RECORD = '/api/fees/5/payments'
const old = makePayment({ id: 8, receiptNumber: 'RCPT-2026-000008', status: 'CANCELLED', cancelledAt: '2026-12-22T09:00:00', cancellationReason: 'Bounced cheque', paymentMethod: 'CHEQUE' })
const online = makePayment({ id: 7, receiptNumber: 'RCPT-2026-000007', paymentMethod: 'ONLINE', gatewayPaymentId: 'pay_1' })

/** The page of fee 5, with one normal, one cancelled and one online payment. */
const start = async (routes: Record<string, Route> = {}) => {
  const calls = stubApi({ '/api/fees/5': ok(makeFee()), [`GET ${RECORD}`]: ok([makePayment(), old, online]), ...routes })
  renderAt('/accountant/fees/5', signedIn('ACCOUNTANT'))
  await screen.findByText('RCPT-2026-000009')
  return calls
}
const list = async (routes: Record<string, Route> = {}, path = '/admin/fees/payments') => {
  const calls = stubApi({ '/api/payments?': ok(pageOf([makePayment(), old])), ...routes })
  renderAt(path, signedIn('ADMIN'))
  await screen.findByText('RCPT-2026-000009')
  return calls
}
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string | RegExp) => userEvent.click(dialog().getByRole('button', { name }))
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const row = (receipt: string) => within(screen.getByText(receipt).closest('tr')!)
const balance = () => within(screen.getByRole('region', { name: 'Fee' })).getByText('Balance').nextElementSibling

it('records a payment and shows the new balance', async () => {
  let paid = false
  await start({
    '/api/fees/5': () => ok(makeFee(paid ? { balanceAmount: 0, amountPaid: 35000, status: 'PAID' } : {})),
    [`POST ${RECORD}`]: () => {
      paid = true
      return ok(makePayment({ amount: 30000 }))
    },
  })
  await click('Record payment')
  expect(field('Amount')).toHaveAccessibleDescription('Balance ₹30,000')
  expect(field('Date')).toHaveValue('2026-12-26')
  expect(dialog().queryByRole('option', { name: 'Online' })).not.toBeInTheDocument()
  await press('Pay in full')
  put('Method', 'CASH')
  put('Installment number', '2')
  await press('Record ₹30,000')
  expect(await screen.findByText('Recorded ₹30,000 from Meena Rao')).toBeInTheDocument()
  expect(sentBodies('POST', RECORD)).toEqual([{ amount: 30000, paymentDate: '2026-12-26', paymentMethod: 'CASH', installmentNumber: 2 }])
  await waitFor(() => expect(balance()).toHaveTextContent('₹0'))
  expect(screen.queryByRole('button', { name: 'Record payment' })).not.toBeInTheDocument()
})

it('refuses more than the balance, zero and a future date', async () => {
  await start()
  await click('Record payment')
  put('Amount', '30000.01')
  put('Date', '2026-12-27')
  put('Installment number', '0')
  await press(/^Record/)
  expect(field('Amount')).toHaveAccessibleDescription('The balance is ₹30,000')
  expect(field('Date')).toHaveAccessibleDescription('The date cannot be in the future')
  expect(field('Method')).toHaveAccessibleDescription('Method is required')
  expect(field('Installment number')).toHaveAccessibleDescription('Enter a whole number from 1')
  put('Amount', '0')
  await press(/^Record/)
  expect(field('Amount')).toHaveAccessibleDescription('Enter an amount above 0')
  expect(sentBodies('POST', RECORD)).toEqual([])
})

it('accepts paise and sends them exactly', async () => {
  await start({ [`POST ${RECORD}`]: ok(makePayment({ amount: 2000.5 })) })
  await click('Record payment')
  put('Amount', '2000.50')
  put('Method', 'UPI')
  put('Reference', ' UPI-1 ')
  await press('Record ₹2,000.50')
  await waitFor(() => expect(sentBodies('POST', RECORD)).toEqual([{ amount: 2000.5, paymentDate: '2026-12-26', paymentMethod: 'UPI', referenceNumber: 'UPI-1' }]))
})

it.each([['a lost connection', () => Promise.reject(new TypeError('offline'))], ['a server error', () => fail(500)]])(
  '%s warns that the payment may be saved and loads the list again', async (_, reply) => {
    const calls = await start({ [`POST ${RECORD}`]: reply })
    await click('Record payment')
    put('Amount', '100')
    put('Method', 'CASH')
    const loads = () => calls.filter(c => c === RECORD).length
    const before = loads()
    await press('Record ₹100')
    expect(await dialog().findByRole('alert')).toHaveTextContent('This payment may have been saved. Check the list below before you record it again.')
    // The attempt itself and the list.
    await waitFor(() => expect(loads()).toBe(before + 2))
    expect(sentBodies('POST', RECORD)).toHaveLength(1)
  })

it('a refusal because the balance changed shows the reason and the new balance', async () => {
  let changed = false
  await start({
    '/api/fees/5': () => ok(makeFee(changed ? { balanceAmount: 50 } : {})),
    [`POST ${RECORD}`]: () => {
      changed = true
      return refuse(400, 'Payment exceeds the remaining balance of 50.00')
    },
  })
  await click('Record payment')
  put('Amount', '100')
  put('Method', 'CASH')
  await press('Record ₹100')
  expect(await dialog().findByRole('alert')).toHaveTextContent('Payment exceeds the remaining balance of 50.00')
  await waitFor(() => expect(field('Amount')).toHaveAccessibleDescription('Balance ₹50'))
})

it('a double click records one payment', async () => {
  await start({ [`POST ${RECORD}`]: () => new Promise(done => setTimeout(() => done(ok(makePayment())), 50)) })
  await click('Record payment')
  put('Amount', '100')
  put('Method', 'CASH')
  await userEvent.dblClick(dialog().getByRole('button', { name: 'Record ₹100' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(sentBodies('POST', RECORD)).toHaveLength(1)
})

it('edits method, reference and notes only', async () => {
  await start({ 'PUT /api/payments/9': ok(makePayment()) })
  await click('Edit payment RCPT-2026-000009')
  expect(dialog().queryByLabelText('Amount')).not.toBeInTheDocument()
  put('Reference', '')
  put('Notes', 'Paid by father')
  await press('Save changes')
  await waitFor(() => expect(sentBodies('PUT', '/api/payments/9')).toEqual([{ referenceNumber: '', notes: 'Paid by father' }]))
})

it('cancelling needs a reason and says where the money goes', async () => {
  await start({ 'DELETE /api/payments/9': ok(makePayment({ status: 'CANCELLED' })) })
  await click('Cancel payment RCPT-2026-000009')
  expect(dialog().getByText(/₹5,000 goes back to the balance/)).toBeInTheDocument()
  await press('Cancel payment')
  expect(field('Reason')).toHaveAccessibleDescription('Reason is required')
  put('Reason', 'Entered twice')
  await press('Cancel payment')
  expect(await screen.findByText('Cancelled payment RCPT-2026-000009')).toBeInTheDocument()
  expect(sentBodies('DELETE', '/api/payments/9')).toEqual([{ reason: 'Entered twice' }])
})

it('an online payment cannot be cancelled here', async () => {
  await start()
  expect(screen.queryByRole('button', { name: 'Cancel payment RCPT-2026-000007' })).not.toBeInTheDocument()
  await click('Edit payment RCPT-2026-000007')
  expect(field('Method')).toBeDisabled()
  expect(dialog().getByText(/Refunds go through Razorpay/)).toBeInTheDocument()
})

it('a cancelled payment shows when and why, and offers no changes', async () => {
  await start()
  expect(row('RCPT-2026-000008').getByText('Cancelled')).toBeInTheDocument()
  expect(row('RCPT-2026-000008').getByText('22 Dec 2026: Bounced cheque')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /(Edit|Cancel) payment RCPT-2026-000008/ })).not.toBeInTheDocument()
})

it('finds payments by student, receipt number, method, status and dates', async () => {
  const calls = await list({}, '/admin/fees/payments?method=UPI&status=SUCCESS&from=2026-12-01&to=2026-12-31')
  expect(calls).toContain('/api/payments?method=UPI&status=SUCCESS&from=2026-12-01&to=2026-12-31&page=0&size=20')
  expect(screen.getByRole('link', { name: 'Payments' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getAllByRole('link', { name: 'Meena Rao' })[0]).toHaveAttribute('href', '/admin/fees/5')
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '' } })
  fireEvent.change(screen.getByLabelText('Search payments'), { target: { value: 'RCPT-2026' } })
  await waitFor(() => expect(calls).toContain('/api/payments?search=RCPT-2026&method=UPI&status=SUCCESS&from=2026-12-01&page=0&size=20'))
})

it('shows the date under the receipt number, so that the list fits a laptop', async () => {
  await list()
  expect(row('RCPT-2026-000009').getAllByRole('cell')[0]).toHaveTextContent('RCPT-2026-00000920 Dec 2026')
  expect(screen.queryByRole('columnheader', { name: 'Date' })).not.toBeInTheDocument()
})

it('ignores dates in the address that are not dates', async () => {
  const calls = await list({}, '/admin/fees/payments?from=soon&to=2026-02-31')
  expect(calls).toContain('/api/payments?page=0&size=20')
})

it('downloads a receipt under its number and shows why it failed', async () => {
  await list({ '/api/payments/9/receipt': ok('pdf'), '/api/payments/8/receipt': refuse(409, 'No receipt for this one') })
  await click('Download receipt RCPT-2026-000009')
  await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'RCPT-2026-000009.pdf'))
  await click('Download receipt RCPT-2026-000008')
  expect(await screen.findByRole('alert')).toHaveTextContent('No receipt for this one')
})
