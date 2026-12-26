import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import { listQuery, MAX_OPTIONS } from './query'
import type { Enrollment, EnrollmentStatus, PageResponse } from './types'

export const enrollmentStatusLabel: Record<EnrollmentStatus, string> = {
  ENROLLED: 'Enrolled',
  COMPLETED: 'Completed',
  DROPPED: 'Dropped',
  CANCELLED: 'Cancelled',
}

/** One page of enrollments, newest first. The backend has no text search for them. */
export function useEnrollments(filters: { batchId: string; status: string; page: number }) {
  const query = listQuery(filters)
  return useQuery({
    queryKey: ['enrollments', query],
    queryFn: ({ signal }) => api<PageResponse<Enrollment>>(`/api/enrollments?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

/** Who finished a batch, for a select: the first 100. */
export function useCompletedEnrollments(batchId: string) {
  return useQuery({
    queryKey: ['enrollments', 'completed', batchId],
    queryFn: ({ signal }) => api<PageResponse<Enrollment>>(`/api/enrollments?batchId=${batchId}&status=COMPLETED&size=${MAX_OPTIONS}`, { signal }),
    enabled: batchId !== '',
  })
}

/** Also brings back a student who dropped out of, or was cancelled from, the same batch. */
export function enroll(body: Schemas['EnrollmentCreateRequest']): Promise<Enrollment> {
  return api('/api/enrollments', { method: 'POST', json: body })
}

export function setEnrollmentStatus(id: number, status: 'COMPLETED' | 'DROPPED'): Promise<Enrollment> {
  return api(`/api/enrollments/${id}`, { method: 'PUT', json: { status } })
}

export function cancelEnrollment(id: number): Promise<void> {
  return api(`/api/enrollments/${id}`, { method: 'DELETE' })
}
