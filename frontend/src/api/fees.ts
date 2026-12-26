import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type { Schemas } from './contract'
import { listQuery, MAX_OPTIONS, toOptions } from './query'
import type { Enrollment, FeeAccount, FeeStatus, PageResponse } from './types'

export const feeStatusLabel: Record<FeeStatus, string> = {
  PENDING: 'Not paid',
  PARTIALLY_PAID: 'Partly paid',
  PAID: 'Paid',
  CANCELLED: 'Cancelled',
}

/** One page of fees, earliest due date first. `status` may also be OVERDUE, which the backend filters by date. */
export function useFees({ status, page, ...filters }: { search: string; batchId: string; status: FeeStatus | 'OVERDUE' | ''; page: number }) {
  const query = listQuery({ ...filters, ...(status === 'OVERDUE' ? { overdue: 'true' } : { status }), page })
  return useQuery({
    queryKey: ['fees', 'list', query],
    queryFn: ({ signal }) => api<PageResponse<FeeAccount>>(`/api/fees?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

/** `null` means that there is no such fee. */
export function useFee(id: string) {
  return useQuery({
    queryKey: ['fees', 'one', id],
    queryFn: async () => {
      try {
        return await api<FeeAccount>(`/api/fees/${id}`)
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }
    },
    enabled: id !== '',
  })
}

/** Also charges a cancelled fee again: there is only ever one fee per enrollment. */
export function createFee(body: Schemas['FeeCreateRequest']): Promise<FeeAccount> {
  return api('/api/fees', { method: 'POST', json: body })
}

/** Fields left out stay as they are. */
export function updateFee(id: number, body: Schemas['FeeUpdateRequest']): Promise<FeeAccount> {
  return api(`/api/fees/${id}`, { method: 'PUT', json: body })
}

/** Refused once anything has been paid. */
export function cancelFee(id: number): Promise<void> {
  return api(`/api/fees/${id}`, { method: 'DELETE' })
}

/** Who in a batch has no fee yet, for a select. */
export function useUncharged(batchId: string) {
  const query = useQuery({
    queryKey: ['enrollments', 'uncharged', batchId],
    queryFn: ({ signal }) => api<PageResponse<Enrollment>>(`/api/enrollments?batchId=${batchId}&size=${MAX_OPTIONS}`, { signal }),
    enabled: batchId !== '',
  })
  const students = (query.data?.content ?? []).filter(e => e.feeAccountId === null && (e.status === 'ENROLLED' || e.status === 'COMPLETED'))
  const { hint } = toOptions(query.data, query.isError, e => ({ value: String(e.id), label: e.studentName }))
  return { students, hint: hint ?? (query.isSuccess && students.length === 0 ? 'Everyone in this batch has a fee.' : undefined) }
}

/** All fees of one student, cancelled ones too. Students can read their own. */
export function useStudentFees(studentId: number) {
  return useQuery({ queryKey: ['fees', 'student', studentId], queryFn: () => api<FeeAccount[]>(`/api/students/${studentId}/fees`) })
}
