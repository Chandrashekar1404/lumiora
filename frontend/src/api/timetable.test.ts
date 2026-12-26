import { QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { ok, stubApi } from '../test/api'
import { makeClass } from '../test/fixtures'
import { testQueryClient } from '../test/renderApp'
import { classStatus, entriesToday, useTodaysClasses } from './timetable'
import type { TimetableEntry } from './types'

function wrapper({ children }: { children: ReactNode }) {
  return createElement(QueryClientProvider, { client: testQueryClient() }, children)
}

afterEach(() => vi.unstubAllGlobals())

const entry = (partial: Partial<TimetableEntry>) => makeClass({ dayOfWeek: 'WEDNESDAY', startTime: '09:30:00', endTime: '11:00:00', ...partial })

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
