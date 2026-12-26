import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Lead } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeCourse, makeLead, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const PATH = '/api/leads/1/convert'
const running = makeBatch({ id: 2, name: 'Running Batch', status: 'ONGOING', startDate: '2026-11-01' })
const full = makeBatch({ id: 3, name: 'Full Batch', availableSeats: 0, startDate: '2027-02-01' })

const start = async (lead: Lead = makeLead(), routes: Record<string, Route> = {}) => {
  const calls = stubApi({
    '/api/leads': ok(pageOf([lead])),
    '/api/courses/1': ok(makeCourse()),
    '/api/courses': ok(pageOf([makeCourse()])),
    '/api/batches': (url: string) => ok(pageOf(url.includes('ONGOING') ? [running] : [full, makeBatch()])),
    [`POST ${PATH}`]: ok({ leadId: 1, studentName: 'Kiran Das', batchName: 'Morning Batch' }),
    ...routes,
  })
  renderAt('/counselor/leads', signedIn('COUNSELOR'))
  await screen.findByText('Kiran Das')
  return calls
}
const open = () => userEvent.click(screen.getByRole('button', { name: 'Convert Kiran Das to a student' }))
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const pickBatch = async (name: RegExp) => {
  await userEvent.click(dialog().getByRole('combobox', { name: 'Batch' }))
  await userEvent.click(await dialog().findByRole('option', { name }))
}

it('is offered for open leads only', async () => {
  await start(makeLead({ status: 'LOST' }))
  expect(screen.queryByRole('button', { name: /Convert/ })).not.toBeInTheDocument()
})

it("offers open batches of the lead's course, soonest first, with full ones disabled", async () => {
  const calls = await start()
  await open()
  await userEvent.click(dialog().getByRole('combobox', { name: 'Batch' }))
  await dialog().findByRole('option', { name: /Morning Batch/ })
  expect(dialog().getAllByRole('option').map(o => o.firstChild!.textContent)).toEqual(['Running Batch', 'Morning Batch', 'Full Batch'])
  expect(dialog().getByRole('option', { name: /Full Batch/ })).toHaveAttribute('aria-disabled', 'true')
  expect(dialog().getByText('Full Stack Java · starts 5 Jan 2027 · 8 seats left')).toBeInTheDocument()
  const asked = calls.filter(c => c.startsWith('/api/batches'))
  expect(asked).toHaveLength(2)
  for (const call of asked) expect(call).toMatch(/active=true.*courseId=1/)
})

it('converts with the batch, password, discount and due date', async () => {
  const calls = await start()
  await open()
  await pickBatch(/Morning Batch/)
  expect(await dialog().findByText('Course fee ₹35,000 · to pay ₹35,000')).toBeInTheDocument()
  expect(field('Fee due date')).toHaveValue('2027-01-05')
  put('Discount', '5000')
  expect(dialog().getByText('Course fee ₹35,000 · to pay ₹30,000')).toBeInTheDocument()
  put('Initial password', 'secret123')
  await press('Convert to student')
  expect(await screen.findByText('Kiran Das is now a student in Morning Batch')).toBeInTheDocument()
  expect(sentBodies('POST', PATH)).toEqual([{
    batchId: 1, password: 'secret123', createFeeAccount: true, feeDiscount: 5000, feeDueDate: '2027-01-05', sendWelcomeEmail: true,
  }])
  // The password travels in the request body only.
  expect(calls.join()).not.toContain('secret123')
  expect(document.body).not.toHaveTextContent('secret123')
})

it('suggests today as due date for a batch that is already running', async () => {
  await start()
  await open()
  await pickBatch(/Running Batch/)
  expect(field('Fee due date')).toHaveValue('2026-12-26')
})

it('turning the fee off sends no discount or due date', async () => {
  await start()
  await open()
  await pickBatch(/Morning Batch/)
  await userEvent.click(await dialog().findByLabelText('Create a fee account'))
  expect(dialog().queryByLabelText('Discount')).not.toBeInTheDocument()
  await userEvent.click(field('Send a welcome email'))
  put('Initial password', 'secret123')
  await press('Convert to student')
  await waitFor(() => expect(sentBodies('POST', PATH)).toEqual([{ batchId: 1, password: 'secret123', createFeeAccount: false, sendWelcomeEmail: false }]))
})

it('a free course has no fee fields', async () => {
  await start(makeLead(), { '/api/courses/1': ok(makeCourse({ fee: 0 })) })
  await open()
  await pickBatch(/Morning Batch/)
  expect(await dialog().findByText('This course is free, so no fee account is created.')).toBeInTheDocument()
  expect(dialog().queryByLabelText('Discount')).not.toBeInTheDocument()
})

it('checks batch, password, discount and due date before sending', async () => {
  await start()
  await open()
  await press('Convert to student')
  expect(field('Batch')).toHaveAccessibleDescription('Choose a batch from the list')
  expect(field('Initial password')).toHaveAccessibleDescription('At least 8 characters, with a letter and a number.')
  await pickBatch(/Morning Batch/)
  await dialog().findByText(/Course fee/)
  put('Initial password', 'secret123')
  put('Discount', '40000')
  put('Fee due date', '')
  await press('Convert to student')
  expect(field('Discount')).toHaveAccessibleDescription('The discount cannot be more than the course fee')
  expect(field('Fee due date')).toHaveAccessibleDescription('Fee due date is required')
  expect(sentBodies('POST', PATH)).toEqual([])
})

it('a batch whose name was edited afterwards is not sent', async () => {
  await start()
  await open()
  await pickBatch(/Morning Batch/)
  await userEvent.type(field('Batch'), 'x')
  put('Initial password', 'secret123')
  await press('Convert to student')
  expect(field('Batch')).toHaveAccessibleDescription('Choose a batch from the list')
  expect(sentBodies('POST', PATH)).toEqual([])
})

it('asks for a missing email first, saves it, then continues', async () => {
  await start(makeLead({ email: null }), { 'PUT /api/leads/1': ok(makeLead({ email: 'kiran@new.in' })) })
  await open()
  expect(dialog().queryByLabelText('Batch')).not.toBeInTheDocument()
  await press('Save and continue')
  expect(field('Email')).toHaveAccessibleDescription('Invalid email address')
  put('Email', 'kiran@new.in')
  await press('Save and continue')
  expect(await screen.findByLabelText('Batch')).toBeInTheDocument()
  expect(dialog().getByText(/kiran@new.in/)).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/leads/1')).toEqual([{ email: 'kiran@new.in' }])
})

it('a double click sends one request, and a refusal keeps the dialog open', async () => {
  let finish = () => {}
  await start(makeLead(), {
    [`POST ${PATH}`]: () => new Promise(resolve => { finish = () => resolve(refuse(409, 'A user with this email already exists')) }),
  })
  await open()
  await pickBatch(/Morning Batch/)
  put('Initial password', 'secret123')
  await userEvent.dblClick(dialog().getByRole('button', { name: 'Convert to student' }))
  expect(sentBodies('POST', PATH)).toHaveLength(1)
  finish()
  expect(await dialog().findByRole('alert')).toHaveTextContent('A user with this email already exists')
  expect(field('Initial password')).toHaveValue('secret123')
  expect(screen.queryByText(/is now a student/)).not.toBeInTheDocument()
})
