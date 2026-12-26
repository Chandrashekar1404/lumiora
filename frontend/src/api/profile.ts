import { api } from './client'
import type { Schemas } from './contract'
import type { AuthResponse, CurrentUser } from './types'

/** Fields left out stay as they are. */
export function updateMe(body: Schemas['UpdateProfileRequest']): Promise<CurrentUser> {
  return api('/api/auth/me', { method: 'PUT', json: body })
}

/** Signs out every other session; this one goes on with the tokens in the reply. */
export function changePassword(body: Schemas['ChangePasswordRequest']): Promise<AuthResponse> {
  return api('/api/auth/change-password', { method: 'POST', json: body })
}
