import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { AuthContext, type AuthContextValue } from '../../auth/authContext'
import { ApiError } from '../../api/client'
import type { CurrentUser } from '../../api/types'
import { LoginPage } from './LoginPage'

const admin: CurrentUser = { id: 1, email: 'a@lumiora.com', firstName: 'A', lastName: 'B', fullName: 'A B', phone: null, role: 'ADMIN', status: 'ACTIVE', organizationId: 1, organizationName: 'Org', lastLoginAt: null }

function renderLogin(login: AuthContextValue['login'], entry: string | { pathname: string; state: unknown } = '/login') {
  const value: AuthContextValue = { status: 'signedOut', user: null, signedOutByUser: false, login, logout: vi.fn(), updateUser: vi.fn(), replaceSession: vi.fn() }
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin" element={<h1>Admin home</h1>} />
          <Route path="/admin/batches" element={<h1>Batches</h1>} />
          <Route path="/forgot-password" element={<h1>Forgot</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

async function fillAndSubmit(email = 'a@lumiora.com', password = 'secret123') {
  if (email) await userEvent.type(screen.getByLabelText('Email'), email)
  if (password) await userEvent.type(screen.getByLabelText('Password'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

it('has a page title, not a greeting', () => {
  renderLogin(vi.fn())
  expect(screen.getByRole('heading', { level: 1, name: 'Sign in to Lumiora' })).toBeInTheDocument()
})

it('signs in and goes to the role home', async () => {
  const login = vi.fn().mockResolvedValue(admin)
  renderLogin(login)
  await fillAndSubmit()
  expect(login).toHaveBeenCalledWith('a@lumiora.com', 'secret123')
  expect(await screen.findByRole('heading', { name: 'Admin home' })).toBeInTheDocument()
})

it('returns to the page the user was trying to open', async () => {
  renderLogin(vi.fn().mockResolvedValue(admin), { pathname: '/login', state: { from: { pathname: '/admin/batches' } } })
  await fillAndSubmit()
  expect(await screen.findByRole('heading', { name: 'Batches' })).toBeInTheDocument()
})

it('shows required-field errors without calling the API', async () => {
  const login = vi.fn()
  renderLogin(login)
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email')
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password')
  expect(login).not.toHaveBeenCalled()
})

it.each([
  [401, 'Invalid email or password'],
  [423, 'Account is temporarily locked after too many failed attempts. Try again later.'],
  [403, 'Account or organization is inactive'],
])('shows the backend message for a %s', async (status, message) => {
  renderLogin(vi.fn().mockRejectedValue(new ApiError(status, message)))
  await fillAndSubmit()
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
})

it('disables the button while signing in', async () => {
  renderLogin(vi.fn(() => new Promise<CurrentUser>(() => {})))
  await fillAndSubmit()
  expect(screen.getByRole('button', { name: 'Sign in' })).toHaveAttribute('aria-busy', 'true')
})

it('can show and hide the password', async () => {
  renderLogin(vi.fn())
  const field = screen.getByLabelText('Password')
  expect(field).toHaveAttribute('type', 'password')
  await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
  expect(field).toHaveAttribute('type', 'text')
  await userEvent.click(screen.getByRole('button', { name: 'Hide password' }))
  expect(field).toHaveAttribute('type', 'password')
})

it('shows a notice passed from another page', () => {
  renderLogin(vi.fn(), { pathname: '/login', state: { notice: 'Password updated. Sign in with your new password.' } })
  expect(screen.getByRole('status')).toHaveTextContent('Password updated. Sign in with your new password.')
})

it('links to forgot password', () => {
  renderLogin(vi.fn())
  expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute('href', '/forgot-password')
})
