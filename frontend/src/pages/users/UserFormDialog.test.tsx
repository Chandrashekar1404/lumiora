import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeOrganization, makeUser, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const start = async (role: 'ADMIN' | 'SUPER_ADMIN', list: User[], routes: Record<string, Route> = {}) => {
  stubApi({
    '/api/users': ok(pageOf(list)),
    '/api/organizations': ok([makeOrganization(), makeOrganization({ id: 2, name: 'Closed Institute', active: false })]),
    'POST /api/users': ok(makeUser()),
    'PUT /api/users': ok(makeUser()),
    ...routes,
  })
  renderAt(role === 'ADMIN' ? '/admin/users' : '/super-admin/users', signedIn(role))
  await screen.findByText(list[0].fullName, { selector: 'td *' })
}
const dialog = () => within(screen.getByRole('dialog'))
const field = (name: string) => dialog().getByLabelText(name)
// Set at once: typing letter by letter is slow enough to time out on a busy machine.
const type = async (name: string, value: string) => {
  fireEvent.change(field(name), { target: { value } })
}
const choose = (name: string, option: string) => userEvent.selectOptions(field(name), option)
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const openAdd = () => userEvent.click(screen.getByRole('button', { name: 'Add user' }))
const openEdit = (name: string) => userEvent.click(screen.getByRole('button', { name: `Edit ${name}` }))
const options = (name: string) => [...field(name).querySelectorAll('option')].map(o => o.textContent)

const fillPerson = async () => {
  await type('First name', 'Kiran')
  await type('Last name', 'Das')
  await type('Email', 'kiran@demo.in')
  await type('Phone', '9000011111')
  await type('Initial password', 'Welcome123')
}
const person = { firstName: 'Kiran', lastName: 'Das', email: 'kiran@demo.in', phone: '9000011111', password: 'Welcome123', sendWelcomeEmail: true }

it('an admin creates a trainer in their own organization', async () => {
  await start('ADMIN', [makeUser()])
  await openAdd()
  expect(dialog().queryByLabelText('Organization')).not.toBeInTheDocument()
  expect(options('Role')).not.toContain('Super admin')
  expect(options('Role')).toEqual(expect.arrayContaining(['Team leader', 'Trainer quality manager']))
  await fillPerson()
  await choose('Role', 'Trainer')
  await press('Add user')
  expect(await screen.findByText('Added Kiran Das')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(sentBodies('POST', '/api/users')).toEqual([{ ...person, role: 'TRAINER' }])
})

it('a super admin must pick an organization, and only active ones are offered', async () => {
  await start('SUPER_ADMIN', [makeUser()])
  await openAdd()
  await fillPerson()
  await choose('Role', 'Trainer')
  await waitFor(() => expect(options('Organization')).toEqual(['Choose an organization', 'Demo Institute']))
  await press('Add user')
  expect(field('Organization')).toHaveAccessibleDescription('Organization is required')
  await choose('Organization', 'Demo Institute')
  await press('Add user')
  await screen.findByText('Added Kiran Das')
  expect(sentBodies('POST', '/api/users')).toEqual([{ ...person, role: 'TRAINER', organizationId: 1 }])
})

it('choosing Super admin hides the organization and does not send one', async () => {
  await start('SUPER_ADMIN', [makeUser()])
  await openAdd()
  await fillPerson()
  await waitFor(() => expect(options('Organization')).toHaveLength(2))
  await choose('Organization', 'Demo Institute')
  await choose('Role', 'Super admin')
  expect(dialog().queryByLabelText('Organization')).not.toBeInTheDocument()
  await userEvent.click(field('Send a welcome email'))
  await press('Add user')
  await screen.findByText('Added Kiran Das')
  expect(sentBodies('POST', '/api/users')).toEqual([{ ...person, role: 'SUPER_ADMIN', sendWelcomeEmail: false }])
})

it('names every missing field and focuses the first', async () => {
  await start('ADMIN', [makeUser()])
  await openAdd()
  await press('Add user')
  expect(field('First name')).toHaveAccessibleDescription('First name is required')
  expect(field('Email')).toHaveAccessibleDescription('Email is required')
  expect(field('Phone')).toHaveAccessibleDescription('Phone must be 7-15 digits, optionally starting with +')
  expect(field('Role')).toHaveAccessibleDescription('Role is required')
  expect(field('Initial password')).toBeInvalid()
  expect(field('First name')).toHaveFocus()
  expect(sentBodies('POST', '/api/users')).toEqual([])
})

it('shows a duplicate email conflict and keeps what was typed', async () => {
  await start('ADMIN', [makeUser()], { 'POST /api/users': refuse(409, 'A user with this email already exists') })
  await openAdd()
  await fillPerson()
  await choose('Role', 'Trainer')
  await press('Add user')
  expect(await dialog().findByRole('alert')).toHaveTextContent('A user with this email already exists')
  expect(field('Email')).toHaveValue('kiran@demo.in')
  expect(screen.queryByText('Added Kiran Das')).not.toBeInTheDocument()
})

it("edit sends only what changed, and '' for a cleared last name", async () => {
  await start('ADMIN', [makeUser()])
  await openEdit('Asha Reddy')
  expect(dialog().queryByLabelText('Initial password')).not.toBeInTheDocument()
  await type('Last name', '')
  await type('Phone', '9000022222')
  await press('Save changes')
  expect(await screen.findByText('Saved changes to Asha')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/users/7')).toEqual([{ lastName: '', phone: '9000022222' }])
})

it('edit without a change closes without a request', async () => {
  await start('ADMIN', [makeUser({ phone: null })])
  await openEdit('Asha Reddy')
  await press('Save changes')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(sentBodies('PUT', '/api/users/7')).toEqual([])
})

it('warns that a new email or role signs the user out', async () => {
  await start('ADMIN', [makeUser()])
  await openEdit('Asha Reddy')
  const warning = /signed out and need to sign in again/
  expect(dialog().queryByText(warning)).not.toBeInTheDocument()
  await choose('Role', 'Counselor')
  expect(dialog().getByText(warning)).toBeInTheDocument()
})

it('edit offers no move into or out of Super admin', async () => {
  await start('SUPER_ADMIN', [makeUser(), makeUser({ id: 9, fullName: 'Root Two', role: 'SUPER_ADMIN', organizationId: null, organizationName: null })])
  await openEdit('Asha Reddy')
  expect(options('Role')).not.toContain('Super admin')
  await press('Cancel')
  await openEdit('Root Two')
  expect(options('Role')).toEqual(['Super admin'])
})

it("opening another user shows their values and nothing of the first user's", async () => {
  await start('ADMIN', [makeUser(), makeUser({ id: 8, firstName: 'Imran', fullName: 'Imran Khan', email: 'imran@demo.in' })], {
    'PUT /api/users/7': refuse(409, 'A user with this email already exists'),
  })
  await openEdit('Asha Reddy')
  await type('Email', 'imran@demo.in')
  await press('Save changes')
  await dialog().findByRole('alert')
  await press('Cancel')
  await openEdit('Imran Khan')
  expect(field('First name')).toHaveValue('Imran')
  expect(dialog().queryByRole('alert')).not.toBeInTheDocument()
})

it('my own row shows You and cannot be edited here', async () => {
  await start('ADMIN', [makeUser({ id: 1, fullName: 'Ravi Kumar' }), makeUser()])
  const mine = within(screen.getByText('Ravi Kumar', { selector: 'td *' }).closest('tr')!)
  expect(mine.getByText('You')).toBeInTheDocument()
  expect(mine.queryByRole('button')).not.toBeInTheDocument()
})
