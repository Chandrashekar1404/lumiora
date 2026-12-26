import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { ok, stubApi } from '../test/api'
import { testQueryClient } from '../test/renderApp'
import {
  classStatus, entriesToday, useEnrollmentTrend, usePaymentsTodayCount, useRecentPayments, useTodaysClasses,
} from './dashboard'
import type { TimetableEntry } from './types'

function wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client: testQueryClient() }, children)
}

afterEach(() => vi.unstubAllGlobals())

function entry(partial: Partial<TimetableEntry>): TimetableEntry {
  return {
    id: 1, dayOfWeek: 'WEDNESDAY', startTime: '09:30:00', endTime: '11:00:00', room: 'Lab 2', topic: null,
    active: true, batchStatus: 'ONGOING', batchStartDate: '2026-12-01', batchEndDate: '2027-02-28', batchName: 'Batch 14', courseName: 'Java Full Stack', trainerName: 'Rahul Verma', ...partial,
  }
}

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

describe('useTodaysClasses', () => {
  it("keeps today's active classes, earliest first", async () => {
    stubApi({
      '/api/timetable': ok([
        entry({ id: 1, startTime: '14:00:00', endTime: '15:00:00' }),
        entry({ id: 2, active: false }),
        entry({ id: 3, startTime: '09:30:00' }),
        entry({ id: 4, dayOfWeek: 'MONDAY' }),
      ]),
    })
    const wednesday = new Date(2026, 11, 16, 10, 0)
    const { result } = renderHook(() => useTodaysClasses(wednesday), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data!.map(e => e.id)).toEqual([3, 1])
  })

  // 16 December 2026 is a Wednesday; late in the evening the UTC day is still the same local day.
  const ids = (now: Date, ...entries: TimetableEntry[]) => entriesToday(entries, now).map(e => e.id)
  const evening = new Date(2026, 11, 16, 23, 30)
  const earlyMorning = new Date(2026, 11, 16, 0, 30)

  it('leaves out a class of a batch that starts tomorrow', () => {
    expect(ids(evening, entry({ batchStartDate: '2026-12-17' }))).toEqual([])
  })
  it('leaves out a class of a batch that ended yesterday', () => {
    expect(ids(earlyMorning, entry({ batchEndDate: '2026-12-15' }))).toEqual([])
  })
  it("keeps a class on the batch's first and last day", () => {
    expect(ids(earlyMorning, entry({ batchStartDate: '2026-12-16' }))).toEqual([1])
    expect(ids(evening, entry({ batchEndDate: '2026-12-16' }))).toEqual([1])
  })
  it('leaves out classes of completed and cancelled batches', () => {
    expect(ids(evening, entry({ batchStatus: 'COMPLETED' }), entry({ batchStatus: 'CANCELLED' }))).toEqual([])
  })
})

describe('classStatus', () => {
  const at10 = new Date(2026, 11, 16, 10, 0)
  it('is in progress between start and end', () => {
    expect(classStatus(entry({ startTime: '09:30:00', endTime: '11:00:00' }), at10)).toBe('inProgress')
  })
  it('is upcoming before the start', () => {
    expect(classStatus(entry({ startTime: '11:00:00', endTime: '12:00:00' }), at10)).toBe('upcoming')
  })
  it('is finished after the end', () => {
    expect(classStatus(entry({ startTime: '08:00:00', endTime: '09:00:00' }), at10)).toBe('finished')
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
