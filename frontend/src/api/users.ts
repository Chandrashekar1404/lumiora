import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import type { PageResponse, User } from './types'

export const USERS_PAGE_SIZE = 20

/** Empty values mean "any". `page` starts at 0. */
export type UserFilters = { role: string; status: string; search: string; organizationId: string; page: number }

/** One page of the users the caller may see. The previous page stays visible while the next one loads. */
export function useUsers({ page, ...filters }: UserFilters) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
  query.set('page', String(page))
  query.set('size', String(USERS_PAGE_SIZE))
  return useQuery({
    queryKey: ['users', query.toString()],
    queryFn: ({ signal }) => api<PageResponse<User>>(`/api/users?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function createUser(body: Schemas['UserCreateRequest']): Promise<User> {
  return api('/api/users', { method: 'POST', json: body })
}

/** Fields left out stay as they are; '' clears an optional one. */
export function updateUser(id: number, body: Schemas['UserUpdateRequest']): Promise<User> {
  return api(`/api/users/${id}`, { method: 'PUT', json: body })
}

/** Ends the user's sessions too. Their records are kept; the backend never deletes a user. */
export function deactivateUser(id: number): Promise<void> {
  return api(`/api/users/${id}`, { method: 'DELETE' })
}

export function activateUser(id: number): Promise<void> {
  return api(`/api/users/${id}/activate`, { method: 'PUT' })
}

/** Lifts a lockout after failed sign-ins, or the status Locked. */
export function unlockUser(id: number): Promise<void> {
  return api(`/api/users/${id}/unlock`, { method: 'POST' })
}

/** Succeeds even if no email goes out: the backend skips inactive users, and only logs it while mail is off. */
export function sendPasswordReset(id: number): Promise<void> {
  return api(`/api/users/${id}/send-password-reset`, { method: 'POST' })
}

export function setUserPassword(id: number, newPassword: string): Promise<void> {
  const body: Schemas['AdminSetPasswordRequest'] = { newPassword }
  return api(`/api/users/${id}/password`, { method: 'PUT', json: body })
}
