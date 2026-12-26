import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeUser, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const start = async (user: User, routes: Record<string, Route> = {}) => {
  const calls = stubApi({ '/api/users': ok(pageOf([user])), ...routes })
  renderAt('/admin/users', signedIn('ADMIN'))
  await userEvent.click(await screen.findByRole('button', { name: `More actions for ${user.fullName}` }))
  return calls
}
const dialog = () => within(screen.getByRole('dialog'))
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const offered = () => within(dialog().getByRole('list')).getAllByRole('button').map(b => b.textContent)

it.each<[string, Partial<User>, string[]]>([
  ['an active user', {}, ['Send password reset email', 'Set a new password', 'Deactivate']],
  ['a user locked out after failed sign-ins', { locked: true }, ['Unlock', 'Send password reset email', 'Set a new password', 'Deactivate']],
  ['a user with status Locked', { status: 'LOCKED' }, ['Unlock', 'Set a new password', 'Deactivate']],
  ['an inactive user', { status: 'INACTIVE' }, ['Set a new password', 'Activate']],
])('offers what fits %s', async (_, extra, expected) => {
  await start(makeUser(extra))
  expect(offered()).toEqual(expected)
})

it('deactivating asks first, then refreshes the list', async () => {
  let status: User['status'] = 'ACTIVE'
  await start(makeUser(), {
    'GET /api/users': () => ok(pageOf([makeUser({ status })])),
    'DELETE /api/users/7': () => { status = 'INACTIVE'; return ok(null) },
  })
  await press('Deactivate')
  expect(dialog().getByText(/will be signed out and can't sign in until you activate the account again/)).toBeInTheDocument()
  expect(sentBodies('DELETE', '/api/users/7')).toHaveLength(0)
  await press('Deactivate')
  expect(await screen.findByText('Deactivated Asha Reddy')).toBeInTheDocument()
  expect(await screen.findByText('Inactive', { selector: 'td *' })).toBeInTheDocument()
  expect(sentBodies('DELETE', '/api/users/7')).toHaveLength(1)
})

it.each([
  ['Activate', { status: 'INACTIVE' }, 'PUT', '/api/users/7/activate', 'Activated Asha Reddy'],
  ['Unlock', { locked: true }, 'POST', '/api/users/7/unlock', 'Unlocked Asha Reddy'],
  // The backend does not say whether an email went out.
  ['Send password reset email', {}, 'POST', '/api/users/7/send-password-reset', 'Password reset email requested for Asha Reddy'],
] as const)('%s confirms, calls the backend and says what happened', async (action, extra, method, path, message) => {
  await start(makeUser(extra), { [`${method} ${path}`]: ok(null) })
  await press(action)
  await userEvent.click(dialog().getAllByRole('button').at(-1)!)
  expect(await screen.findByText(message)).toBeInTheDocument()
  expect(sentBodies(method, path)).toHaveLength(1)
})

it('a refused action keeps the dialog open with the reason and claims no success', async () => {
  await start(makeUser(), { 'DELETE /api/users/7': refuse(400, 'You cannot deactivate this account') })
  await press('Deactivate')
  await press('Deactivate')
  expect(await dialog().findByRole('alert')).toHaveTextContent('You cannot deactivate this account')
  expect(screen.getByRole('status', { hidden: true })).toBeEmptyDOMElement()
})

describe('setting a new password', () => {
  const type = (label: string, text: string) => userEvent.type(dialog().getByLabelText(label), text)

  it('must meet the rule and match its confirmation', async () => {
    await start(makeUser())
    await press('Set a new password')
    await type('New password', 'short')
    await press('Set password')
    expect(dialog().getByLabelText('New password')).toBeInvalid()
    expect(dialog().getByLabelText('Confirm new password')).toHaveAccessibleDescription("Passwords don't match")
    expect(sentBodies('PUT', '/api/users/7/password')).toHaveLength(0)
  })

  it('sends it exactly as typed, in the request body only', async () => {
    const calls = await start(makeUser(), { 'PUT /api/users/7/password': ok(null) })
    await press('Set a new password')
    await type('New password', ' Secret123 ')
    await type('Confirm new password', ' Secret123 ')
    await press('Set password')
    expect(await screen.findByText('Set a new password for Asha Reddy')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sentBodies('PUT', '/api/users/7/password')).toEqual([{ newPassword: ' Secret123 ' }])
    expect(calls.join()).not.toContain('Secret123')
    expect(document.body.textContent).not.toContain('Secret123')
  })
})
