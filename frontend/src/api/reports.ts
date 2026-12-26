import { useQuery } from '@tanstack/react-query'
import { saveBlob } from '../lib/saveBlob'
import { api, apiBlob } from './client'
import type { AttendanceReport, EnrollmentReport, FinanceReport, LeadReport } from './types'

/** Dates are 'YYYY-MM-DD'; a missing one leaves that side open. Only super admins choose an organization. */
export type ReportScope = { organizationId: string; from?: string; to?: string }

export type Dataset = 'payments' | 'enrollments' | 'attendance' | 'leads'

function withScope(path: string, { organizationId, from, to }: ReportScope): string {
  const query = new URLSearchParams()
  if (organizationId) query.set('organizationId', organizationId)
  if (from) query.set('fromDate', from)
  if (to) query.set('toDate', to)
  return query.size > 0 ? `${path}?${query}` : path
}

function useReport<T>(name: string, scope: ReportScope) {
  const path = withScope(`/api/reports/${name}`, scope)
  return useQuery({ queryKey: ['reports', path], queryFn: ({ signal }) => api<T>(path, { signal }) })
}

export const useFinanceReport = (scope: ReportScope) => useReport<FinanceReport>('finance', scope)
export const useEnrollmentReport = (scope: ReportScope) => useReport<EnrollmentReport>('enrollments', scope)
export const useAttendanceReport = (scope: ReportScope) => useReport<AttendanceReport>('attendance', scope)
export const useLeadReport = (scope: ReportScope) => useReport<LeadReport>('leads', scope)

export async function exportCsv(dataset: Dataset, scope: ReportScope): Promise<void> {
  const file = await apiBlob(withScope(`/api/reports/export/${dataset}`, scope))
  const days = [scope.from && `-${scope.from}`, scope.to && `-to-${scope.to}`].filter(Boolean).join('')
  saveBlob(file, `lumiora-${dataset}${days}.csv`)
}
