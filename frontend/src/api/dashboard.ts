import { useQuery } from '@tanstack/react-query'
import type { FinanceDashboard, Role, RoleDashboard } from './types'
import { api } from './client'
import type { NavCountKey } from '../shell/nav'

/** The signed-in user's own dashboard. The shell and the dashboard page share this one request. */
export function useMyDashboard() {
  return useQuery({ queryKey: ['dashboard', 'me'], queryFn: () => api<RoleDashboard>('/api/dashboard/me') })
}

export function useFinanceDashboard(enabled = true) {
  return useQuery({
    queryKey: ['dashboard', 'finance'],
    queryFn: () => api<FinanceDashboard>('/api/dashboard/finance'),
    enabled,
  })
}

/** Numbers shown next to menu entries. Only admins have them for now. */
export function useNavCounts(role: Role): Partial<Record<NavCountKey, number>> {
  const isAdmin = role === 'ADMIN'
  const me = useMyDashboard()
  const finance = useFinanceDashboard(isAdmin)
  if (!isAdmin) return {}
  return {
    newLeads: me.data?.admin?.leadsByStatus?.NEW,
    overdueFees: finance.data?.summary?.overdueFeeAccounts,
  }
}
