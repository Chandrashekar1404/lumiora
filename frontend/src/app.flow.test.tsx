import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { tokens } from './auth/tokens'
import { AppRoutes } from './routes'
import { testQueryClient } from './test/renderApp'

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
    <QueryClientProvider client={testQueryClient()}>
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin/reports']}>
        <AppRoutes />
        <Where />
      </MemoryRouter>
    </AuthProvider>
    </QueryClientProvider>,
  )
  expect(screen.getByTestId('where')).toHaveTextContent('/login')
  await userEvent.type(screen.getByLabelText('Email'), 'x@y.z')
  await userEvent.type(screen.getByLabelText('Password'), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  await screen.findByRole('heading', { level: 1, name: 'Reports' })
  expect(screen.getByTestId('where')).toHaveTextContent('/admin/reports')
})

function session(role: string, firstName: string) {
  return json(200, {
    success: true, message: 'ok', timestamp: '',
    data: {
      token: 'a', refreshToken: 'r', tokenType: 'Bearer', expiresIn: 900, email: 'x@y.z', role,
      user: { id: 1, email: 'x@y.z', firstName, lastName: 'K', fullName: `${firstName} K`, phone: null, role, status: 'ACTIVE', organizationId: 1, organizationName: 'Org', lastLoginAt: null },
    },
  })
}

it.each([
  ['TRAINER', '/trainer'],
  ['ADMIN', '/admin'],
])('after someone signs out, the next user (%s) starts on their own dashboard', async (nextRole, home) => {
  tokens.set('a', 'r')
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/api/auth/refresh')) return session('ADMIN', 'First')
    if (url.endsWith('/api/auth/login')) return session(nextRole, 'Second')
    if (url.endsWith('/api/auth/logout')) return json(200, { success: true, message: 'ok', timestamp: '' })
    return json(500, { success: false, message: 'not needed here', timestamp: '' })
  }))
  render(
    <QueryClientProvider client={testQueryClient()}>
      <AuthProvider>
        <MemoryRouter initialEntries={['/admin/reports']}>
          <AppRoutes />
          <Where />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  )
  await userEvent.click(await screen.findByRole('button', { name: /First K/ }))
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))
  await userEvent.type(await screen.findByLabelText('Email'), 'x@y.z')
  await userEvent.type(screen.getByLabelText('Password'), 'secret123')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('button', { name: /Second K/ })).toBeInTheDocument()
  expect(screen.getByTestId('where').textContent).toBe(home)
})
