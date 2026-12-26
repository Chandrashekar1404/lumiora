import { useQuery } from '@tanstack/react-query'
import { MAX_ROWS } from '../components/dashboard/limits'
import { monthRanges } from '../lib/format'
import { api } from './client'
import type { FeeAccount, FinanceDashboard, PageResponse } from './types'

export type MonthAmount = { label: string; amount: number; current: boolean }

/** Collections in each of the last 6 months, oldest first. The backend leaves out months without payments. */
export function collectionTrend(monthly: FinanceDashboard['monthlyCollections'], today: Date): MonthAmount[] {
  return monthRanges(today, 6).map(({ label, from, current }) => {
    const [year, month] = from.split('-').map(Number)
    const amount = monthly.find(m => m.year === year && m.month === month)?.amount ?? 0
    return { label, amount, current }
  })
}

/** Fee accounts past their due date with a balance left, oldest due date first. */
export function useOverdueFees() {
  return useQuery({
    queryKey: ['fees', 'overdue'],
    queryFn: () => api<PageResponse<FeeAccount>>(`/api/fees?overdue=true&size=${MAX_ROWS}`),
  })
}
