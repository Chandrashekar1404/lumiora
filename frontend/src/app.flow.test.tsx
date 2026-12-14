import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { tokens } from './auth/tokens'
import { AppRoutes } from './routes'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

beforeEach(() => {
  localStorage.clear()
  tokens.clear()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(200, {
    success: true, message: 'ok', timestamp: '',
    data: {
      token: 'a', refreshToken: 'r', tokenType: 'Bearer', expiresIn: 900, email: 'x@y.z', role: 'ADMIN',
      user: { id: 1, email: 'x@y.z', firstName: 'R', lastName: 'K', fullName: 'R K', phone: null, role: 'ADMIN', status: 'ACTIVE', organizationId: 1, organizationName: 'Org', lastLoginAt: null },
    },
  })))
})
afterEach(() => vi.unstubAllGlobals())

it('after signing in, the user lands on the page they first asked for, not the dashboard', async () => {
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin/students']}>
        <AppRoutes />
        <Where />
      </MemoryRouter>
    </AuthProvider>,
  )
  expect(screen.getByTestId('where')).toHaveTextContent('/login')
  await userEvent.type(screen.getByLabelText('Email'), 'x@y.z')
  await userEvent.type(screen.getByLabelText('Password'), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { name: 'Admin dashboard' })
  expect(screen.getByTestId('where')).toHaveTextContent('/admin/students')
})
