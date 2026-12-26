import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import type { CurrentUser, Role } from '../../api/types'
import { AuthProvider } from '../../auth/AuthProvider'
import { tokens } from '../../auth/tokens'
import { ToastProvider } from '../../components/ui'
import { AppRoutes } from '../../routes'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { testQueryClient, testUser } from '../../test/renderApp'

const session = (n: number, user: CurrentUser) => ok({ token: `access-${n}`, refreshToken: `refresh-${n}`, tokenType: 'Bearer', expiresIn: 900, email: user.email, role: user.role, user })

afterEach(() => {
  vi.unstubAllGlobals()
  tokens.clear()
})

/** The whole app with the real session handling, as after a reload. */
const open = async (path: string) => {
  const view = render(
    <QueryClientProvider client={testQueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <ToastProvider><AppRoutes /></ToastProvider>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
  await screen.findByRole('button', { name: /Kumar/ })
  return view
}
const start = (routes: Record<string, Route> = {}, user: Partial<CurrentUser> = {}, role: Role = 'ACCOUNTANT', path = '/accountant/profile') => {
  tokens.set('access-0', 'refresh-0')
  stubApi({ '/api/auth/refresh': session(1, { ...testUser(role), phone: '9000011111', ...user }), ...routes })
  return open(path)
}
const details = () => within(screen.getByRole('region', { name: 'Your details' }))
const password = () => within(screen.getByRole('region', { name: 'Password' }))
const put = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const save = () => userEvent.click(details().getByRole('button', { name: 'Save changes' }))
const change = () => userEvent.click(password().getByRole('button', { name: 'Change password' }))
const fill = (current: string, next: string, repeat = next) => {
  put('Current password', current)
  put('New password', next)
  put('Repeat new password', repeat)
}

it('saves only what changed and updates the name in the top bar', async () => {
  await start({ 'PUT /api/auth/me': ok({ ...testUser('ACCOUNTANT'), firstName: 'Ravindra', fullName: 'Ravindra Kumar', phone: '9000011111' }) })
  put('First name', ' Ravindra ')
  await save()
  expect(await screen.findByRole('button', { name: /Ravindra Kumar/ })).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/auth/me')).toEqual([{ firstName: 'Ravindra' }])
  expect(screen.getByText('Saved your details')).toBeInTheDocument()
  // Nothing is left to save.
  await save()
  expect(sentBodies('PUT', '/api/auth/me')).toHaveLength(1)
})

it('a phone number can be changed but not removed', async () => {
  await start({ 'PUT /api/auth/me': refuse(409, 'Phone number is already in use') })
  put('Phone', '')
  await save()
  expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('A phone number can be changed but not removed')
  put('Phone', '12')
  await save()
  expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription(/7-15 digits/)
  put('Phone', '9000022222')
  await save()
  expect(await details().findByRole('alert')).toHaveTextContent('Phone number is already in use')
})

it('email, role and organization are read-only', async () => {
  await start()
  for (const text of ['x@lumiora.com', 'Accountant', 'Demo Institute', 'Ask an admin to change these.']) expect(details().getByText(text)).toBeInTheDocument()
  expect(screen.queryByLabelText('Email')).not.toBeInTheDocument()
})

it('a super admin is sent to another super admin', async () => {
  await start({}, { organizationId: null, organizationName: null }, 'SUPER_ADMIN', '/super-admin/profile')
  expect(details().getByText('Ask another super admin to change these.')).toBeInTheDocument()
})

it('a wrong current password shows on its field', async () => {
  await start({ 'POST /api/auth/change-password': refuse(400, 'Current password is incorrect') })
  fill('wrong-1', 'brand-new-1')
  await change()
  await waitFor(() => expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription('Current password is incorrect'))
})

it('the new password must follow the rule and match its repeat', async () => {
  await start()
  fill('', 'short')
  await change()
  expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription('Current password is required')
  expect(screen.getByLabelText('New password')).toHaveAccessibleDescription('At least 8 characters, with a letter and a number.')
  fill('old-pass-1', 'brand-new-1', 'brand-new-2')
  await change()
  expect(screen.getByLabelText('Repeat new password')).toHaveAccessibleDescription("The passwords don't match")
  expect(sentBodies('POST', '/api/auth/change-password')).toEqual([])
})

it('after a change the new tokens are used, also after a reload', async () => {
  const { unmount } = await start({ 'POST /api/auth/change-password': session(2, testUser('ACCOUNTANT')) })
  fill('old-pass-1', 'brand-new-1')
  await change()
  expect(await screen.findByText('Password changed. Other devices have been signed out.')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/auth/change-password')).toEqual([{ currentPassword: 'old-pass-1', newPassword: 'brand-new-1' }])
  for (const label of ['Current password', 'New password', 'Repeat new password']) expect(screen.getByLabelText(label)).toHaveValue('')
  expect(tokens.getAccess()).toBe('access-2')
  unmount()
  await open('/accountant/profile')
  expect(sentBodies('POST', '/api/auth/refresh').at(-1)).toEqual({ refreshToken: 'refresh-2' })
})

it('the account menu opens the profile', async () => {
  await start({}, {}, 'ACCOUNTANT', '/accountant')
  await userEvent.click(screen.getByRole('button', { name: /Ravi Kumar/ }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Your profile' }))
  expect(screen.getByRole('heading', { level: 1, name: 'Your profile' })).toBeInTheDocument()
  expect(screen.queryByRole('menu')).not.toBeInTheDocument()
})
