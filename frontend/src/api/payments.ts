import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { saveBlob } from '../lib/saveBlob'
import { api, apiBlob } from './client'
import type { Schemas } from './contract'
import { listQuery } from './query'
import type { PageResponse, Payment, PaymentMethod, PaymentStatus } from './types'

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  ONLINE: 'Online',
  OTHER: 'Other',
}

export const paymentStatusLabel: Record<PaymentStatus, string> = { SUCCESS: 'Paid', CANCELLED: 'Cancelled' }

/** One page of payments, latest first. Dates are 'YYYY-MM-DD', and both days count. */
export function usePayments(filters: { search: string; method: string; status: string; from: string; to: string; page: number }) {
  const query = listQuery(filters)
  return useQuery({
    queryKey: ['payments', 'list', query],
    queryFn: ({ signal }) => api<PageResponse<Payment>>(`/api/payments?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function useFeePayments(feeId: number) {
  return useQuery({ queryKey: ['payments', 'fee', feeId], queryFn: () => api<Payment[]>(`/api/fees/${feeId}/payments`) })
}

export function recordPayment(feeId: number, body: Schemas['PaymentCreateRequest']): Promise<Payment> {
  return api(`/api/fees/${feeId}/payments`, { method: 'POST', json: body })
}

/** The amount can't be changed: cancel the payment and record it again. */
export function updatePayment(id: number, body: Schemas['PaymentUpdateRequest']): Promise<Payment> {
  return api(`/api/payments/${id}`, { method: 'PUT', json: body })
}

/** Puts the amount back on the balance. */
export function cancelPayment(id: number, reason: string): Promise<Payment> {
  return api(`/api/payments/${id}`, { method: 'DELETE', json: { reason } })
}

export async function downloadReceipt(payment: Payment): Promise<void> {
  saveBlob(await apiBlob(`/api/payments/${payment.id}/receipt`), `${payment.receiptNumber}.pdf`)
}

export function useStudentPayments(studentId: number) {
  return useQuery({ queryKey: ['payments', 'student', studentId], queryFn: () => api<Payment[]>(`/api/students/${studentId}/payments`) })
}
