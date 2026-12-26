import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import { listQuery } from './query'
import type { Batch, BatchStatus, PageResponse } from './types'

export const batchStatusLabel: Record<BatchStatus, string> = {
  UPCOMING: 'Upcoming',
  ONGOING: 'Ongoing',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

/** One page of batches, latest start first. */
export function useBatches(filters: { search: string; courseId: string; status: string; page: number }) {
  const query = listQuery(filters)
  return useQuery({
    queryKey: ['batches', query],
    queryFn: ({ signal }) => api<PageResponse<Batch>>(`/api/batches?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function createBatch(body: Schemas['BatchCreateRequest']): Promise<Batch> {
  return api('/api/batches', { method: 'POST', json: body })
}

/** Fields left out stay as they are; `clearTrainer` removes the trainer. */
export function updateBatch(id: number, body: Schemas['BatchUpdateRequest']): Promise<Batch> {
  return api(`/api/batches/${id}`, { method: 'PUT', json: body })
}

export function setBatchActive(id: number, active: boolean): Promise<void> {
  return active ? api(`/api/batches/${id}/activate`, { method: 'PUT' }) : api(`/api/batches/${id}`, { method: 'DELETE' })
}
