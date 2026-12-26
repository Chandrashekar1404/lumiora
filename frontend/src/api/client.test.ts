import { api, apiBlob, ApiError, configureClient, refreshSession } from './client'
import { tokens } from '../auth/tokens'
import type { AuthResponse } from './types'

const BASE = 'http://localhost:8080'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}
const ok = <T,>(data: T) => json(200, { success: true, message: 'ok', data, timestamp: '' })
const fail = (status: number, message: string, errors?: Record<string, string>) =>
  json(status, { success: false, message, errors, timestamp: '' })

function authResponse(n: number): AuthResponse {
  return {
    token: `access-${n}`, refreshToken: `refresh-${n}`, tokenType: 'Bearer', expiresIn: 900,
    email: 'a@b.c', role: 'ADMIN',
    user: { id: 1, email: 'a@b.c', firstName: 'A', lastName: 'B', fullName: 'A B', phone: null, role: 'ADMIN', status: 'ACTIVE', organizationId: 1, organizationName: 'Org', lastLoginAt: null },
  }
}

const url = (call: unknown[]) => String(call[0])
const header = (call: unknown[], name: string) => new Headers((call[1] as RequestInit).headers).get(name)

let fetchMock: ReturnType<typeof vi.fn>
const onSessionExpired = vi.fn()

beforeEach(() => {
  localStorage.clear()
  tokens.clear()
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  onSessionExpired.mockReset()
  configureClient({ onSessionExpired })
})
afterEach(() => vi.unstubAllGlobals())

it('unwraps data from the envelope', async () => {
  fetchMock.mockResolvedValue(ok({ n: 1 }))
  await expect(api('/api/x')).resolves.toEqual({ n: 1 })
  expect(url(fetchMock.mock.calls[0])).toBe(`${BASE}/api/x`)
})

it('sends JSON bodies with the right content type', async () => {
  fetchMock.mockResolvedValue(ok(null))
  await api('/api/x', { method: 'POST', json: { a: 1 } })
  const call = fetchMock.mock.calls[0]
  expect(header(call, 'Content-Type')).toBe('application/json')
  expect((call[1] as RequestInit).body).toBe('{"a":1}')
})

it('throws ApiError with the backend message and status', async () => {
  fetchMock.mockResolvedValue(fail(423, 'Account is temporarily locked'))
  await expect(api('/api/x', { auth: false })).rejects.toMatchObject({ status: 423, message: 'Account is temporarily locked' })
})

it('exposes field errors from a 400', async () => {
  fetchMock.mockResolvedValue(fail(400, 'Validation failed', { email: 'Invalid email format' }))
  const err = (await api('/api/x').catch((e: unknown) => e)) as ApiError
  expect(err).toBeInstanceOf(ApiError)
  expect(err.errors).toEqual({ email: 'Invalid email format' })
})

it('maps a network failure to status 0 with a friendly message', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
  await expect(api('/api/x')).rejects.toMatchObject({
    status: 0,
    message: "Can't reach the server. Check your connection and try again.",
  })
})

it('sends the bearer token', async () => {
  tokens.set('access-0', 'refresh-0')
  fetchMock.mockResolvedValue(ok(null))
  await api('/api/x')
  expect(header(fetchMock.mock.calls[0], 'Authorization')).toBe('Bearer access-0')
})

it('on 401 refreshes once and retries with the new token', async () => {
  tokens.set('access-0', 'refresh-0')
  fetchMock
    .mockResolvedValueOnce(fail(401, 'Authentication required'))
    .mockResolvedValueOnce(ok(authResponse(1)))
    .mockResolvedValueOnce(ok('done'))
  await expect(api('/api/x')).resolves.toBe('done')
  expect(url(fetchMock.mock.calls[1])).toBe(`${BASE}/api/auth/refresh`)
  expect(header(fetchMock.mock.calls[2], 'Authorization')).toBe('Bearer access-1')
  expect(tokens.getRefresh()).toBe('refresh-1')
})

it('five parallel 401s trigger exactly one refresh call', async () => {
  tokens.set('access-0', 'refresh-0')
  fetchMock.mockImplementation(async (input: string, init: RequestInit) => {
    if (input.endsWith('/api/auth/refresh')) {
      await new Promise(r => setTimeout(r, 10))
      return ok(authResponse(1))
    }
    const auth = new Headers(init.headers).get('Authorization')
    return auth === 'Bearer access-1' ? ok('done') : fail(401, 'Authentication required')
  })
  const results = await Promise.all([1, 2, 3, 4, 5].map(() => api('/api/x')))
  expect(results).toEqual(['done', 'done', 'done', 'done', 'done'])
  expect(fetchMock.mock.calls.filter(c => url(c).endsWith('/api/auth/refresh'))).toHaveLength(1)
})

it('when refresh fails, clears tokens, calls onSessionExpired once and rejects with 401', async () => {
  tokens.set('access-0', 'refresh-0')
  fetchMock.mockImplementation(async (input: string) =>
    input.endsWith('/api/auth/refresh') ? fail(401, 'Invalid refresh token') : fail(401, 'Authentication required'))
  const results = await Promise.allSettled([api('/api/x'), api('/api/y')])
  expect(results.every(r => r.status === 'rejected' && (r.reason as ApiError).status === 401)).toBe(true)
  expect(tokens.getRefresh()).toBeNull()
  expect(onSessionExpired).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls.filter(c => url(c).endsWith('/api/auth/refresh'))).toHaveLength(1)
})

it('does not try to refresh for /api/auth/login', async () => {
  tokens.set('access-0', 'refresh-0')
  fetchMock.mockResolvedValue(fail(401, 'Invalid email or password'))
  await expect(api('/api/auth/login', { method: 'POST', auth: false, json: {} })).rejects.toMatchObject({ status: 401 })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('does not refresh when there is no refresh token', async () => {
  fetchMock.mockResolvedValue(fail(401, 'Authentication required'))
  await expect(api('/api/x')).rejects.toMatchObject({ status: 401 })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('refreshSession stores the rotated tokens', async () => {
  tokens.set('access-0', 'refresh-0')
  fetchMock.mockResolvedValue(ok(authResponse(2)))
  await expect(refreshSession()).resolves.toMatchObject({ token: 'access-2' })
  expect(tokens.getAccess()).toBe('access-2')
  expect(tokens.getRefresh()).toBe('refresh-2')
})

it('a 401 that arrives after another request refreshed just retries with the new token', async () => {
  tokens.set('access-0', 'refresh-0')
  let release!: () => void
  const slow = new Promise<void>(r => { release = r })
  fetchMock.mockImplementation(async (input: string, init: RequestInit) => {
    if (input.endsWith('/api/auth/refresh')) return ok(authResponse(1))
    const auth = new Headers(init.headers).get('Authorization')
    if (input.endsWith('/slow') && auth === 'Bearer access-0') { await slow; return fail(401, 'expired') }
    return auth === 'Bearer access-1' ? ok('done') : fail(401, 'expired')
  })
  const slowCall = api('/api/slow')
  await api('/api/fast')          // refreshes to access-1
  release()
  await expect(slowCall).resolves.toBe('done')
  expect(fetchMock.mock.calls.filter(c => url(c).endsWith('/api/auth/refresh'))).toHaveLength(1)
})

it('a network failure during refresh keeps the refresh token', async () => {
  tokens.set('access-0', 'refresh-0')
  fetchMock.mockImplementation(async (input: string) => {
    if (input.endsWith('/api/auth/refresh')) throw new TypeError('Failed to fetch')
    return fail(401, 'expired')
  })
  await expect(api('/api/x')).rejects.toMatchObject({ status: 0 })
  expect(tokens.getRefresh()).toBe('refresh-0')
  expect(onSessionExpired).not.toHaveBeenCalled()
})

describe('apiBlob', () => {
  const pdf = () => new Response('%PDF-1.7', { status: 200, headers: { 'Content-Type': 'application/pdf' } })

  it('returns the file and sends the bearer token', async () => {
    tokens.set('access-0', 'refresh-0')
    fetchMock.mockResolvedValue(pdf())
    const blob = await apiBlob('/api/file')
    expect(blob.size).toBe(8)
    expect(header(fetchMock.mock.calls[0], 'Authorization')).toBe('Bearer access-0')
  })

  it('a download with an expired token refreshes once and succeeds', async () => {
    tokens.set('access-0', 'refresh-0')
    fetchMock.mockResolvedValueOnce(fail(401, 'Expired')).mockResolvedValueOnce(ok(authResponse(1))).mockResolvedValueOnce(pdf())
    expect((await apiBlob('/api/file')).size).toBe(8)
    expect(fetchMock.mock.calls.map(url)).toEqual([`${BASE}/api/file`, `${BASE}/api/auth/refresh`, `${BASE}/api/file`])
    expect(header(fetchMock.mock.calls[2], 'Authorization')).toBe('Bearer access-1')
  })

  it("throws the backend's reason for a refusal", async () => {
    fetchMock.mockResolvedValue(fail(409, 'Revoked certificates cannot be downloaded'))
    await expect(apiBlob('/api/file')).rejects.toMatchObject({ status: 409, message: 'Revoked certificates cannot be downloaded' })
  })
})
