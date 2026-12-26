import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import { listQuery } from './query'
import type { AttendanceRecord, AttendanceStatus, AttendanceSummary, PageResponse, SheetRow } from './types'

export const attendanceLabel: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half day',
}

export const sheetKey = (batchId: number | null, date: string) => ['attendance', 'sheet', batchId, date]

/** The enrolled students of a batch, by name, with what is recorded for the day so far. */
export function useSheet(batchId: number | null, date: string) {
  return useQuery({
    queryKey: sheetKey(batchId, date),
    queryFn: ({ signal }) => api<SheetRow[]>(`/api/attendance/batch/${batchId}/sheet?date=${date}`, { signal }),
    enabled: batchId !== null,
  })
}

/** Records or corrects the students it is given and leaves the others alone. Someone newly absent is notified. */
export function saveSheet(body: Schemas['BulkAttendanceRequest']): Promise<AttendanceRecord[]> {
  return api('/api/attendance/bulk', { method: 'POST', json: body })
}

/** A student's own record, latest day first. */
export function useMyAttendance(studentId: number, page: number) {
  return useQuery({
    queryKey: ['attendance', 'student', studentId, page],
    queryFn: ({ signal }) => api<PageResponse<AttendanceRecord>>(`/api/students/${studentId}/attendance?${listQuery({ page })}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

export function useMyAttendanceSummary(studentId: number) {
  return useQuery({
    queryKey: ['attendance', 'student', studentId, 'summary'],
    queryFn: () => api<AttendanceSummary>(`/api/students/${studentId}/attendance/summary`),
  })
}
