import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import type { LookupOption, LookupResult } from '../components/Lookup'
import { countLabel, shortDate } from '../lib/format'
import { listQuery, MAX_OPTIONS, PAGE_SIZE } from './query'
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

export type BatchOption = LookupOption & { startDate: string; courseId: number }

function toBatchOption(batch: Batch): BatchOption {
  const seats = batch.availableSeats > 0 ? `${countLabel(batch.availableSeats, 'seat', 'seats')} left` : 'full'
  return {
    value: String(batch.id),
    label: batch.name,
    detail: `${batch.courseName} · starts ${shortDate(batch.startDate)} · ${seats}`,
    disabled: batch.availableSeats <= 0,
    startDate: batch.startDate,
    courseId: batch.courseId,
  }
}

/** Batches students can join, soonest start first. The backend filters by one status at a time, so this asks twice. */
export async function findOpenBatches(search: string, courseId: number | null | undefined, signal: AbortSignal): Promise<LookupResult<BatchOption>> {
  const pages = await Promise.all(
    ['UPCOMING', 'ONGOING'].map(status => {
      const query = new URLSearchParams({ status, active: 'true', size: String(MAX_OPTIONS) })
      if (courseId) query.set('courseId', String(courseId))
      if (search) query.set('search', search)
      return api<PageResponse<Batch>>(`/api/batches?${query}`, { signal })
    }),
  )
  return {
    options: pages.flatMap(p => p.content).sort((a, b) => a.startDate.localeCompare(b.startDate)).map(toBatchOption),
    total: pages.reduce((sum, p) => sum + p.totalElements, 0),
  }
}

/** Any batch by name or code, for filters. */
export async function findBatches(search: string, signal: AbortSignal): Promise<LookupResult<LookupOption>> {
  const query = new URLSearchParams({ size: String(PAGE_SIZE) })
  if (search) query.set('search', search)
  const page = await api<PageResponse<Batch>>(`/api/batches?${query}`, { signal })
  return { options: page.content.map(b => ({ value: String(b.id), label: b.name, detail: `${b.code} · ${b.courseName}` })), total: page.totalElements }
}

export function useBatch(id: string) {
  return useQuery({ queryKey: ['batches', 'one', id], queryFn: () => api<Batch>(`/api/batches/${id}`), enabled: id !== '' })
}
