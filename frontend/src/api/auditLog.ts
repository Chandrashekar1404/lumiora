import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import { listQuery } from './query'
import type { AuditEntry, PageResponse } from './types'

/** What the backend calls the records it logs, in the words the pages use. */
export const recordLabel: Record<string, string> = {
  Assignment: 'Assignment',
  AssignmentSubmission: 'Submission',
  Attendance: 'Attendance',
  Batch: 'Batch',
  Certificate: 'Certificate',
  Course: 'Course',
  Enrollment: 'Enrollment',
  Exam: 'Exam',
  ExamResult: 'Exam result',
  FeeAccount: 'Fee',
  Lead: 'Lead',
  Material: 'Material',
  OnlinePaymentOrder: 'Online payment',
  Organization: 'Organization',
  Payment: 'Payment',
  Report: 'Report',
  Student: 'Student',
  TimetableEntry: 'Class',
  Trainer: 'Trainer',
  User: 'User',
}

type AuditFilters = { actorUserId: string; action: string; entityType: string; /** Days, 'YYYY-MM-DD'; both count in full. */ from: string; to: string; page: number }

/** One page of the audit log, latest first. */
export function useAuditLog({ from, to, page, ...filters }: AuditFilters) {
  const query = listQuery({ ...filters, from: from && `${from}T00:00:00`, to: to && `${to}T23:59:59.999999`, page })
  return useQuery({
    queryKey: ['audit-logs', 'list', query],
    queryFn: ({ signal }) => api<PageResponse<AuditEntry>>(`/api/audit-logs?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}
