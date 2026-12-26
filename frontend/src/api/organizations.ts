import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Organization } from './types'

/** Every organization, active or not, by name. Only super admins may ask, so others pass `enabled: false`. */
export function useOrganizations(enabled = true) {
  return useQuery({ queryKey: ['organizations'], queryFn: () => api<Organization[]>('/api/organizations'), enabled })
}
