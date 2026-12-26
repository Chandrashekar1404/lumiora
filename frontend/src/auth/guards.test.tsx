import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { AuthContext } from './authContext'
import { RequireAuth } from './guards'
import { landingPath, roleHome } from './roles'
import type { Role } from '../api/types'
import { fakeAuth as auth, renderAt, signedIn } from '../test/renderApp'

// The shell asks the backend for menu counts; these tests don't care about the answer.
beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {}))))
afterEach(() => vi.unstubAllGlobals())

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
  expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Sign in to Lumiora' })).not.toBeInTheDocument()
  expect(screen.getByText('Loading')).toHaveAttribute('role', 'status')
})

it('a student opening /admin sees the no-access page', () => {
  renderAt('/admin', signedIn('STUDENT'))
  expect(screen.getByRole('heading', { name: "You don't have access to this page" })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Go to your dashboard' })).toHaveAttribute('href', '/student')
})

it('/ redirects a trainer to the trainer dashboard', () => {
  renderAt('/', signedIn('TRAINER'))
  expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  expect(screen.getByTestId('where')).toHaveTextContent('/trainer')
})

it('the role home shows who is signed in and lets them sign out', async () => {
  const value = signedIn('TRAINER')
  renderAt('/trainer', value)
  expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Ravi Kumar/ }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
  expect(value.logout).toHaveBeenCalled()
})

it('a signed-in user visiting /login goes to their home', () => {
  renderAt('/login', signedIn('ACCOUNTANT'))
  expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  expect(screen.getByTestId('where')).toHaveTextContent('/accountant')
})

it('a signed-out user at / lands on the sign-in page', () => {
  renderAt('/', auth({}))
  expect(screen.getByRole('heading', { name: 'Sign in to Lumiora' })).toBeInTheDocument()
})

it('unknown path shows the not-found page', () => {
  renderAt('/nope', signedIn('ADMIN'))
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
})

it.each([
  ['no remembered page', undefined, '/admin'],
  ['their own page, query kept', { pathname: '/admin/leads', search: '?page=2' }, '/admin/leads?page=2'],
  ["another role's page", { pathname: '/super-admin/users' }, '/admin'],
  ["another role's home", { pathname: '/trainer' }, '/admin'],
])('landingPath for an admin: %s', (_case, from, expected) => {
  expect(landingPath('ADMIN', from)).toBe(expected)
})
