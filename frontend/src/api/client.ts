import { tokens } from '../auth/tokens'
import type { ApiEnvelope, AuthResponse } from './types'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080'

const NETWORK_MESSAGE = "Can't reach the server. Check your connection and try again."

/** Auth endpoints answer 401 for bad input, never because the access token expired. */
const NO_REFRESH_PATHS = ['/api/auth/login', '/api/auth/refresh', '/api/auth/forgot-password', '/api/auth/reset-password']

export class ApiError extends Error {
  readonly status: number
  readonly errors?: Record<string, string>

  constructor(status: number, message: string, errors?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }
}

export type ApiInit = RequestInit & { json?: unknown; auth?: boolean }

let onSessionExpired: () => void = () => {}

export function configureClient(options: { onSessionExpired: () => void }): void {
  onSessionExpired = options.onSessionExpired
}

async function send<T>(path: string, init: ApiInit): Promise<T> {
  const { json, auth = true, headers, ...rest } = init
  const h = new Headers(headers)
  if (json !== undefined) h.set('Content-Type', 'application/json')
  const access = tokens.getAccess()
  if (auth && access) h.set('Authorization', `Bearer ${access}`)

  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      headers: h,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    })
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE)
  }

  const envelope = (await response.json().catch(() => null)) as ApiEnvelope<T> | null
  if (!response.ok || !envelope || envelope.success === false) {
    throw new ApiError(
      response.status,
      envelope?.message ?? `Something went wrong (error ${response.status}). Try again.`,
      envelope?.errors,
    )
  }
  return envelope.data as T
}

// One refresh at a time: the backend revokes every session of a user
// when a rotated refresh token is presented twice.
let inflight: Promise<AuthResponse> | null = null

export function refreshSession(): Promise<AuthResponse> {
  if (inflight) return inflight
  const refreshToken = tokens.getRefresh()
  if (!refreshToken) return Promise.reject(new ApiError(401, 'Not signed in'))

  inflight = send<AuthResponse>('/api/auth/refresh', { method: 'POST', auth: false, json: { refreshToken } })
    .then(res => {
      tokens.set(res.token, res.refreshToken)
      return res
    })
    .catch((err: unknown) => {
      // Offline is not signed out: keep the refresh token so a retry can work.
      if (err instanceof ApiError && err.status === 0) throw err
      tokens.clear()
      onSessionExpired()
      throw new ApiError(401, 'Your session has ended. Sign in again.')
    })
    .finally(() => {
      inflight = null
    })
  return inflight
}

/** Calls the backend and returns the envelope's data; refreshes the session once on a 401. */
export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const sentWith = tokens.getAccess()
  try {
    return await send<T>(path, init)
  } catch (err) {
    const canRefresh =
      err instanceof ApiError &&
      err.status === 401 &&
      init.auth !== false &&
      !NO_REFRESH_PATHS.includes(path) &&
      tokens.getRefresh() !== null
    if (!canRefresh) throw err
    // Another request may already have refreshed while this one was in flight.
    if (tokens.getAccess() === sentWith) await refreshSession()
    return send<T>(path, init)
  }
}
