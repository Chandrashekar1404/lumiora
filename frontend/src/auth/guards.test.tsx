import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { AuthContext, type AuthContextValue } from './authContext'
import { RequireAuth } from './guards'
import { roleHome } from './roles'
import { AppRoutes } from '../routes'
import type { CurrentUser, Role } from '../api/types'

function user(role: Role): CurrentUser {
  return { id: 1, email: 'x@lumiora.com', firstName: 'Ravi', lastName: 'Kumar', fullName: 'Ravi Kumar', phone: null, role, status: 'ACTIVE', organizationId: 1, organizationName: 'Demo Institute', lastLoginAt: null }
}

function auth(partial: Partial<AuthContextValue>): AuthContextValue {
  return { status: 'signedOut', user: null, login: vi.fn(), logout: vi.fn(), ...partial }
}
const signedIn = (role: Role) => auth({ status: 'signedIn', user: user(role) })

function renderAt(path: string, value: AuthContextValue) {
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

it.each([
  ['SUPER_ADMIN', '/super-admin'],
  ['ADMIN', '/admin'],
  ['TRAINER', '/trainer'],
  ['STUDENT', '/student'],
  ['COUNSELOR', '/counselor'],
  ['ACCOUNTANT', '/accountant'],
] as [Role, string][])('roleHome(%s) is %s', (role, path) => {
  expect(roleHome(role)).toBe(path)
})

it('sends a signed-out user to /login and remembers where they were going', () => {
  function LoginProbe() {
    const location = useLocation()
    return <p>from: {(location.state as { from?: { pathname: string } } | null)?.from?.pathname}</p>
  }
  render(
    <AuthContext.Provider value={auth({})}>
      <MemoryRouter initialEntries={['/admin/batches']}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route element={<RequireAuth />}>
            <Route path="/admin/batches" element={<p>batches</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  expect(screen.getByText('from: /admin/batches')).toBeInTheDocument()
})

it('shows nothing protected while the session is loading', () => {
  renderAt('/admin', auth({ status: 'loading' }))
  expect(screen.queryByRole('heading', { name: 'Admin dashboard' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sign in to Lumiora' })).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
})

it('a student opening /admin sees the no-access page', () => {
  renderAt('/admin', signedIn('STUDENT'))
  expect(screen.getByRole('heading', { name: "You don't have access to this page" })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to your dashboard' })).toHaveAttribute('href', '/student')
})

it('/ redirects a trainer to the trainer dashboard', () => {
  renderAt('/', signedIn('TRAINER'))
  expect(screen.getByRole('heading', { name: 'Trainer dashboard' })).toBeInTheDocument()
})

it('the role home shows who is signed in and a sign out button', () => {
  const value = signedIn('ADMIN')
  renderAt('/admin', value)
  expect(screen.getByRole('heading', { name: 'Admin dashboard' })).toBeInTheDocument()
  expect(screen.getByText('Ravi Kumar · Demo Institute')).toBeInTheDocument()
  screen.getByRole('button', { name: 'Sign out' }).click()
  expect(value.logout).toHaveBeenCalled()
})

it('a signed-in user visiting /login goes to their home', () => {
  renderAt('/login', signedIn('ACCOUNTANT'))
  expect(screen.getByRole('heading', { name: 'Accountant dashboard' })).toBeInTheDocument()
})

it('a signed-out user at / lands on the sign-in page', () => {
  renderAt('/', auth({}))
  expect(screen.getByRole('heading', { name: 'Sign in to Lumiora' })).toBeInTheDocument()
})

it('unknown path shows the not-found page', () => {
  renderAt('/nope', signedIn('ADMIN'))
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
})
