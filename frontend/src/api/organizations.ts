import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import type { Organization } from './types'

/** Every organization, active or not, by name. Only super admins may ask, so others pass `enabled: false`. */
export function useOrganizations(enabled = true) {
  return useQuery({ queryKey: ['organizations'], queryFn: () => api<Organization[]>('/api/organizations'), enabled })
}

export function createOrganization(body: Schemas['OrganizationCreateRequest']): Promise<Organization> {
  return api('/api/organizations', { method: 'POST', json: body })
}

/** Fields left out stay as they are; '' clears an optional one. */
export function updateOrganization(id: number, body: Schemas['OrganizationUpdateRequest']): Promise<Organization> {
  return api(`/api/organizations/${id}`, { method: 'PUT', json: body })
}

/** Deactivating signs out and blocks everyone in the organization; its records are kept. */
export function setOrganizationActive(id: number, active: boolean): Promise<void> {
  return active
    ? api(`/api/organizations/${id}/activate`, { method: 'PUT' })
    : api(`/api/organizations/${id}`, { method: 'DELETE' })
}
