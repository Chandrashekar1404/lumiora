import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { ok, stubApi } from '../test/api'
import { testQueryClient } from '../test/renderApp'
import { useEnrollmentTrend, usePaymentsTodayCount, useRecentPayments } from './dashboard'

function wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client: testQueryClient() }, children)
}

afterEach(() => vi.unstubAllGlobals())

describe('useEnrollmentTrend', () => {
  it('asks for each of the last 6 calendar months and returns their totals, oldest first', async () => {
    const calls = stubApi({ '/api/reports/enrollments': ok({ totalEnrollments: 7 }) })
    const today = new Date(2026, 11, 16, 23, 45)
    const { result } = renderHook(() => useEnrollmentTrend(today), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(calls).toHaveLength(6)
    expect(calls[5]).toContain('fromDate=2026-12-01&toDate=2026-12-31')
    expect(calls[0]).toContain('fromDate=2026-07-01&toDate=2026-07-31')
    expect(result.current.data!.map(m => m.label)).toEqual(['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
    expect(result.current.data![5]).toEqual({ label: 'Dec', count: 7, current: true })
    expect(result.current.data![0].current).toBe(false)
  })
})

describe('payments', () => {
  it('asks for the 5 most recent payments', async () => {
    const calls = stubApi({
      '/api/payments': ok({ content: [{ id: 9 }], page: 0, size: 5, totalElements: 1, totalPages: 1, first: true, last: true }),
    })
    const { result } = renderHook(() => useRecentPayments(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(calls[0]).toBe('/api/payments?size=5')
    expect(result.current.data).toEqual([{ id: 9 }])
  })

  it("counts today's successful payments", async () => {
    const calls = stubApi({
      '/api/payments': ok({ content: [], page: 0, size: 1, totalElements: 3, totalPages: 3, first: true, last: false }),
    })
    const { result } = renderHook(() => usePaymentsTodayCount(new Date(2026, 11, 16, 23, 50)), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(calls[0]).toContain('from=2026-12-16&to=2026-12-16')
    expect(calls[0]).toContain('status=SUCCESS')
    expect(result.current.data).toBe(3)
  })
})
