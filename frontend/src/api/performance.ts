import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { ActiveDay, CounselorPerformance, TrainerPerformance } from './types'

/** First and last day, 'YYYY-MM-DD'. The backend measures at most 366 days. */
export type PerformanceRange = { from: string; to: string }

/** Everyone active, and those no longer active who worked in the period, by name. */
export function useCounselorPerformance({ from, to }: PerformanceRange, enabled = true) {
  return useQuery({
    queryKey: ['performance', 'counselors', from, to],
    queryFn: () => api<CounselorPerformance[]>(`/api/performance/counselors?from=${from}&to=${to}`),
    enabled,
  })
}

export function useTrainerPerformance({ from, to }: PerformanceRange, enabled = true) {
  return useQuery({
    queryKey: ['performance', 'trainers', from, to],
    queryFn: () => api<TrainerPerformance[]>(`/api/performance/trainers?from=${from}&to=${to}`),
    enabled,
  })
}

/** Days with active time, oldest first. Counselors may only ask for their own. */
export function useActiveDays(counselorId: number, { from, to }: PerformanceRange) {
  return useQuery({
    queryKey: ['performance', 'active-days', counselorId, from, to],
    queryFn: () => api<ActiveDay[]>(`/api/performance/counselors/${counselorId}/activity?from=${from}&to=${to}`),
  })
}
