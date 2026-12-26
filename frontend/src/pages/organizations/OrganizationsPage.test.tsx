import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Organization } from '../../api/types'
import { fail, ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeOrganization, makeUser, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const demo = makeOrganization()
const city = makeOrganization({ id: 2, name: 'City Academy', code: 'CITY', email: null, phone: null, address: null })
const closed = makeOrganization({ id: 3, name: 'Old School', code: 'OLD-1', active: false })

const start = async (routes: Record<string, Route> = {}, search = '', list: Organization[] = [demo, city, closed]) => {
  stubApi({ '/api/organizations': ok(list), '/api/users': ok(pageOf([makeUser()])), ...routes })
  renderAt(`/super-admin/organizations${search}`, signedIn('SUPER_ADMIN'))
  await screen.findByRole('table')
  if (!search) await screen.findByText('Demo Institute', { selector: 'td *' })
}
const names = () => screen.getAllByRole('row').slice(1).map(r => within(r).getAllByRole('cell')[0].querySelector('[title]')!.textContent)
const dialog = () => within(screen.getByRole('dialog'))
const type = async (label: string, text: string) => {
  await userEvent.clear(dialog().getByLabelText(label))
  if (text) await userEvent.type(dialog().getByLabelText(label), text)
}
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('lists organizations and filters by name, code and status', async () => {
  await start()
  await waitFor(() => expect(names()).toEqual(['Demo Institute', 'City Academy', 'Old School']))
  expect(screen.getByText('3 organizations')).toBeInTheDocument()
  const box = screen.getByRole('searchbox', { name: 'Search organizations' })
  await userEvent.type(box, 'old-')
  await waitFor(() => expect(names()).toEqual(['Old School']))
  await userEvent.clear(box)
  await userEvent.type(box, 'academy')
  await waitFor(() => expect(names()).toEqual(['City Academy']))
  await userEvent.clear(box)
  await waitFor(() => expect(names()).toHaveLength(3))
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'Inactive')
  expect(names()).toEqual(['Old School'])
  expect(screen.getByTestId('where')).toHaveAttribute('data-search', '?status=INACTIVE')
})

it('offers to clear filters that match nothing', async () => {
  await start({}, '?search=zzz')
  await screen.findByText('No organizations match these filters')
  await click('Clear filters')
  await waitFor(() => expect(names()).toHaveLength(3))
})

it('creates one, leaving out empty optional fields', async () => {
  await start({ 'POST /api/organizations': ok(city) })
  await click('Add organization')
  await type('Name', 'City Academy')
  await type('Code', 'city_2')
  await press('Add organization')
  expect(await screen.findByText('Added City Academy')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/organizations')).toEqual([{ name: 'City Academy', code: 'CITY_2' }])
})

it('checks name, code and email before sending', async () => {
  await start()
  await click('Add organization')
  await type('Code', 'city 2')
  await type('Email', 'office')
  await press('Add organization')
  expect(dialog().getByLabelText('Name')).toHaveAccessibleDescription('Organization name is required')
  expect(dialog().getByLabelText('Code')).toHaveAccessibleDescription("Code must be 2-50 letters, digits, '-' or '_'")
  expect(dialog().getByLabelText('Email')).toHaveAccessibleDescription('Invalid email address')
  expect(sentBodies('POST', '/api/organizations')).toEqual([])
})

it("edit sends only what changed, and '' for a cleared address", async () => {
  await start({ 'PUT /api/organizations/1': ok(demo) })
  await click('Edit Demo Institute')
  await type('Address', '')
  await press('Save changes')
  expect(await screen.findByText('Saved changes to Demo Institute')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/organizations/1')).toEqual([{ address: '' }])
})

it('shows a duplicate code conflict and keeps what was typed', async () => {
  await start({ 'PUT /api/organizations/1': refuse(409, 'An organization with this code already exists') })
  await click('Edit Demo Institute')
  await type('Code', 'CITY')
  await press('Save changes')
  expect(await dialog().findByRole('alert')).toHaveTextContent('An organization with this code already exists')
  expect(dialog().getByLabelText('Code')).toHaveValue('CITY')
})

it('deactivating warns that everyone is signed out, then refreshes', async () => {
  let active = true
  await start({
    'GET /api/organizations': () => ok([makeOrganization({ active })]),
    'DELETE /api/organizations/1': () => { active = false; return ok(null) },
  })
  await click('Deactivate Demo Institute')
  expect(dialog().getByText(/Everyone in Demo Institute will be signed out and can't sign in/)).toBeInTheDocument()
  await press('Deactivate')
  expect(await screen.findByText('Deactivated Demo Institute')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Activate Demo Institute' })).toBeInTheDocument()
})

it('an inactive one can be activated', async () => {
  await start({ 'PUT /api/organizations/3/activate': ok(null) })
  await click('Activate Old School')
  await press('Activate')
  expect(await screen.findByText('Activated Old School')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/organizations/3/activate')).toHaveLength(1)
})

it('its users open in the users list', async () => {
  await start()
  await userEvent.click(screen.getByRole('link', { name: 'Users of City Academy' }))
  expect(screen.getByTestId('where')).toHaveTextContent('/super-admin/users')
  expect(screen.getByTestId('where')).toHaveAttribute('data-search', '?organizationId=2')
  await screen.findByText('Asha Reddy')
})

it('shows an error with Try again when the list fails', async () => {
  stubApi({ '/api/organizations': fail() })
  renderAt('/super-admin/organizations', signedIn('SUPER_ADMIN'))
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
})

it('an admin cannot open the organizations page', async () => {
  stubApi({})
  renderAt('/super-admin/organizations', signedIn('ADMIN'))
  expect(await screen.findByText(/don't have access/i)).toBeInTheDocument()
})
