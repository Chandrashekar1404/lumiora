import { StrictMode, type ReactNode } from 'react'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, render as rtlRender, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './authContext'
import { tokens } from './tokens'
import { testQueryClient } from '../test/renderApp'
import type { AuthResponse } from '../api/types'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
const ok = <T,>(data: T) => json(200, { success: true, message: 'ok', data, timestamp: '' })
const fail = (status: number, message: string) => json(status, { success: false, message, timestamp: '' })

function authResponse(n: number, fullName = 'Asha Reddy'): AuthResponse {
  return {
    token: `access-${n}`, refreshToken: `refresh-${n}`, tokenType: 'Bearer', expiresIn: 900,
    email: 'asha@lumiora.com', role: 'ADMIN',
    user: { id: 1, email: 'asha@lumiora.com', firstName: 'Asha', lastName: 'Reddy', fullName, phone: null, role: 'ADMIN', status: 'ACTIVE', organizationId: 1, organizationName: 'Demo Institute', lastLoginAt: null },
  }
}

function Probe() {
  const { status, user, login, logout } = useAuth()
  return (
    <div>
      <p>status: {status}</p>
      <p>user: {user?.fullName ?? 'none'}</p>
      <button onClick={() => login('asha@lumiora.com', 'secret123')}>login</button>
      <button onClick={() => logout()}>logout</button>
    </div>
  )
}

const refreshCalls = () => fetchMock.mock.calls.filter(c => String(c[0]).endsWith('/api/auth/refresh'))

let queryClient: QueryClient
const render = (ui: ReactNode) => rtlRender(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  queryClient = testQueryClient()
  localStorage.clear()
  tokens.clear()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

it('starts signedOut when there is no refresh token', async () => {
  render(<AuthProvider><Probe /></AuthProvider>)
  expect(await screen.findByText('status: signedOut')).toBeInTheDocument()
  expect(fetchMock).not.toHaveBeenCalled()
})

it('restores the session from a stored refresh token on load', async () => {
  localStorage.setItem('lumiora.refreshToken', 'refresh-0')
  fetchMock.mockResolvedValue(ok(authResponse(1)))
  render(<AuthProvider><Probe /></AuthProvider>)
  expect(screen.getByText('status: loading')).toBeInTheDocument()
  expect(await screen.findByText('status: signedIn')).toBeInTheDocument()
  expect(screen.getByText('user: Asha Reddy')).toBeInTheDocument()
  expect(tokens.getRefresh()).toBe('refresh-1')
})

it('signs out when the stored refresh token is rejected', async () => {
  localStorage.setItem('lumiora.refreshToken', 'stale')
  fetchMock.mockResolvedValue(fail(401, 'Invalid refresh token'))
  render(<AuthProvider><Probe /></AuthProvider>)
  expect(await screen.findByText('status: signedOut')).toBeInTheDocument()
  expect(tokens.getRefresh()).toBeNull()
})

it('login stores tokens and sets the user', async () => {
  fetchMock.mockResolvedValue(ok(authResponse(5)))
  render(<AuthProvider><Probe /></AuthProvider>)
  await screen.findByText('status: signedOut')
  await userEvent.click(screen.getByText('login'))
  expect(await screen.findByText('status: signedIn')).toBeInTheDocument()
  expect(tokens.getAccess()).toBe('access-5')
  const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string)
  expect(body).toEqual({ email: 'asha@lumiora.com', password: 'secret123' })
})

it('logout calls the API, clears tokens and signs out even if the call fails', async () => {
  localStorage.setItem('lumiora.refreshToken', 'refresh-0')
  fetchMock
    .mockResolvedValueOnce(ok(authResponse(1)))
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
  render(<AuthProvider><Probe /></AuthProvider>)
  await screen.findByText('status: signedIn')
  await userEvent.click(screen.getByText('logout'))
  expect(await screen.findByText('status: signedOut')).toBeInTheDocument()
  expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/api\/auth\/logout$/)
  expect(JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string)).toEqual({ refreshToken: 'refresh-1' })
  expect(tokens.getRefresh()).toBeNull()
  expect(tokens.getAccess()).toBeNull()
})

it('restores only once under React StrictMode', async () => {
  localStorage.setItem('lumiora.refreshToken', 'refresh-0')
  fetchMock.mockResolvedValue(ok(authResponse(1)))
  render(<StrictMode><AuthProvider><Probe /></AuthProvider></StrictMode>)
  await screen.findByText('status: signedIn')
  expect(refreshCalls()).toHaveLength(1)
})

it('an expired session elsewhere in the app signs the user out', async () => {
  localStorage.setItem('lumiora.refreshToken', 'refresh-0')
  fetchMock.mockResolvedValueOnce(ok(authResponse(1)))
  render(<AuthProvider><Probe /></AuthProvider>)
  await screen.findByText('status: signedIn')
  const { api } = await import('../api/client')
  fetchMock.mockResolvedValueOnce(fail(401, 'expired')).mockResolvedValueOnce(fail(401, 'Invalid refresh token'))
  await act(async () => { await api('/api/batches').catch(() => {}) })
  await waitFor(() => expect(screen.getByText('status: signedOut')).toBeInTheDocument())
})

it('signing out drops everything loaded for the previous user', async () => {
  localStorage.setItem('lumiora.refreshToken', 'refresh-0')
  fetchMock.mockResolvedValueOnce(ok(authResponse(1))).mockResolvedValueOnce(ok(null))
  render(<AuthProvider><Probe /></AuthProvider>)
  await screen.findByText('status: signedIn')
  queryClient.setQueryData(['dashboard', 'me'], { admin: 'secret numbers' })
  await userEvent.click(screen.getByText('logout'))
  await screen.findByText('status: signedOut')
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
})

it('an expired session also drops everything loaded', async () => {
  localStorage.setItem('lumiora.refreshToken', 'refresh-0')
  fetchMock.mockResolvedValueOnce(ok(authResponse(1)))
  render(<AuthProvider><Probe /></AuthProvider>)
  await screen.findByText('status: signedIn')
  queryClient.setQueryData(['dashboard', 'me'], { admin: 'secret numbers' })
  const { api } = await import('../api/client')
  fetchMock.mockResolvedValueOnce(fail(401, 'expired')).mockResolvedValueOnce(fail(401, 'Invalid refresh token'))
  await act(async () => { await api('/api/batches').catch(() => {}) })
  await screen.findByText('status: signedOut')
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
})
