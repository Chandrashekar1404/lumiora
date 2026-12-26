import { useQuery } from '@tanstack/react-query'
import { MAX_ROWS } from '../components/dashboard/limits'
import { api } from './client'
import type { Lead, PageResponse } from './types'

/** The counselor's open leads with a follow-up date up to today, longest waiting first. */
export function useFollowUpsDue() {
  return useQuery({
    queryKey: ['leads', 'follow-ups'],
    queryFn: () => api<PageResponse<Lead>>(`/api/leads/follow-ups?size=${MAX_ROWS}`),
  })
}
