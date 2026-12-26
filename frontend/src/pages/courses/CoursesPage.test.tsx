import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeCourse, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const java = makeCourse()
const old = makeCourse({ id: 2, name: 'Flash Basics', code: 'FLASH', fee: 0, duration: null, active: false })

const start = async (routes: Record<string, Route> = {}, path = '/admin/courses', role: 'ADMIN' | 'COUNSELOR' = 'ADMIN') => {
  const calls = stubApi({ '/api/courses': ok(pageOf([java, old])), ...routes })
  renderAt(path, signedIn(role))
  await screen.findByText('Full Stack Java')
  return calls.filter(c => c.startsWith('/api/courses'))
}
const row = (name: string) => within(screen.getByText(name).closest('tr')!)
const dialog = () => within(screen.getByRole('dialog'))
const type = async (label: string, text: string) => {
  await userEvent.clear(dialog().getByLabelText(label))
  if (text) await userEvent.type(dialog().getByLabelText(label), text)
}
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('lists courses with fee, code and status, and sends the filters', async () => {
  const calls = await start({}, '/admin/courses?search=a&status=INACTIVE&page=2')
  expect(calls[0]).toBe('/api/courses?search=a&active=false&page=1&size=20')
  for (const text of ['JAVA-FS', '₹35,000', '6 months', 'Active']) expect(row('Full Stack Java').getByText(text)).toBeInTheDocument()
  for (const text of ['₹0', 'No duration', 'Inactive']) expect(row('Flash Basics').getByText(text)).toBeInTheDocument()
})

it('a counselor sees the list without actions, status or filter', async () => {
  await start({}, '/counselor/courses', 'COUNSELOR')
  expect(screen.queryByRole('button', { name: /Add|Edit|Deactivate/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Status' })).not.toBeInTheDocument()
  expect(screen.queryByRole('columnheader', { name: 'Status' })).not.toBeInTheDocument()
})

it('creates a course with the fee as a number and the code in capitals', async () => {
  await start({ 'POST /api/courses': ok(java) })
  await click('Add course')
  await type('Name', 'Data Analytics')
  await type('Code', 'da-1')
  await type('Fee', '18500.50')
  await press('Add course')
  expect(await screen.findByText('Added Data Analytics')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/courses')).toEqual([{ name: 'Data Analytics', code: 'DA-1', fee: 18500.5 }])
})

it('refuses "35,000" and "-1" as a fee and accepts 0', async () => {
  await start({ 'POST /api/courses': ok(java) })
  await click('Add course')
  await type('Name', 'Demo')
  await type('Code', 'DEMO')
  for (const fee of ['35,000', '-1', '']) {
    await type('Fee', fee)
    await press('Add course')
    expect(dialog().getByLabelText('Fee')).toHaveAccessibleDescription('Enter an amount such as 35000')
  }
  await type('Fee', '0')
  await press('Add course')
  await screen.findByText('Added Demo')
  expect(sentBodies('POST', '/api/courses')).toEqual([{ name: 'Demo', code: 'DEMO', fee: 0 }])
})

it('edit sends only what changed', async () => {
  await start({ 'PUT /api/courses/1': ok(java) })
  await click('Edit Full Stack Java')
  await type('Fee', '40000')
  await type('Duration', '')
  await press('Save changes')
  await screen.findByText('Saved changes to Full Stack Java')
  expect(sentBodies('PUT', '/api/courses/1')).toEqual([{ fee: 40000, duration: '' }])
})

it('deactivates after asking and shows a refusal in the dialog', async () => {
  let refused = true
  await start({ 'DELETE /api/courses/1': () => (refused ? refuse(409, 'Try later') : ok(null)) })
  await click('Deactivate Full Stack Java')
  expect(dialog().getByText(/can't be chosen for new batches/)).toBeInTheDocument()
  await press('Deactivate')
  expect(await dialog().findByRole('alert')).toHaveTextContent('Try later')
  refused = false
  await press('Deactivate')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByText('Deactivated Full Stack Java')).toBeInTheDocument()
})
