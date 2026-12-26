import { useQuery } from '@tanstack/react-query'
import { MAX_ROWS } from '../components/dashboard/limits'
import { api } from './client'
import type { AuditAction, AuditEntry, Organization, PageResponse } from './types'

/** Every organization, active or not. */
export function useOrganizations() {
  return useQuery({ queryKey: ['organizations'], queryFn: () => api<Organization[]>('/api/organizations') })
}

/** The latest audit log entries, newest first. */
export function useRecentActivity() {
  return useQuery({
    queryKey: ['audit-logs', 'recent'],
    queryFn: () => api<PageResponse<AuditEntry>>(`/api/audit-logs?size=${MAX_ROWS}`),
    select: page => page.content,
  })
}

export const actionLabel: Record<AuditAction, string> = {
  CREATE: 'Created',
  UPDATE: 'Updated',
  DELETE: 'Deleted',
  LOGIN: 'Signed in',
  LOGOUT: 'Signed out',
  VIEW: 'Viewed',
  DOWNLOAD: 'Downloaded',
  UPLOAD: 'Uploaded',
  PAYMENT: 'Payment',
  STATUS_CHANGE: 'Status changed',
  EXPORT: 'Exported',
  LOGIN_FAILED: 'Failed sign-in',
  PASSWORD_CHANGE: 'Password changed',
  PASSWORD_RESET: 'Password reset',
  CONVERT: 'Lead converted',
}
