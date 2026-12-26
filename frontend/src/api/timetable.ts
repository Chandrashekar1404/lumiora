import { useQuery } from '@tanstack/react-query'
import { localIsoDate } from '../lib/format'
import { api } from './client'
import type { Schemas } from './contract'
import type { DayOfWeek, TimetableEntry } from './types'

export const dayLabel: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
}

const timetable = { queryKey: ['timetable', 'all'], queryFn: () => api<TimetableEntry[]>('/api/timetable') }

/** Every class the signed-in user may see. Admins also get removed ones, as inactive. */
export function useTimetable() {
  return useQuery(timetable)
}

export function createClass(body: Schemas['TimetableCreateRequest']): Promise<TimetableEntry> {
  return api('/api/timetable', { method: 'POST', json: body })
}

/** Replaces the whole class: a room, topic or note left out is cleared. */
export function updateClass(id: number, body: Schemas['TimetableUpdateRequest']): Promise<TimetableEntry> {
  return api(`/api/timetable/${id}`, { method: 'PUT', json: body })
}

export function removeClass(id: number): Promise<void> {
  return api(`/api/timetable/${id}`, { method: 'DELETE' })
}

/** The timetable keeps the classes of batches that were completed or cancelled. */
export function isBatchOver(entry: Pick<TimetableEntry, 'batchStatus'>): boolean {
  return entry.batchStatus === 'COMPLETED' || entry.batchStatus === 'CANCELLED'
}

// Date.getDay(): 0 is Sunday.
const DAYS: DayOfWeek[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']

export function weekdayOf(now: Date): DayOfWeek {
  return DAYS[now.getDay()]
}

/** Today's classes, earliest first: active entries of batches that are running on the local day of `now`. */
export function entriesToday(entries: TimetableEntry[], now: Date): TimetableEntry[] {
  const weekday = weekdayOf(now)
  const day = localIsoDate(now)
  return entries
    .filter(e => e.active && e.dayOfWeek === weekday && !isBatchOver(e))
    .filter(e => e.batchStartDate <= day && day <= e.batchEndDate)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
}

/** Today's active timetable entries, earliest first. The backend scopes the list to the admin's organization. */
export function useTodaysClasses(now: Date) {
  return useQuery({ ...timetable, select: entries => entriesToday(entries, now) })
}

export type ClassStatus = 'upcoming' | 'inProgress' | 'finished'

/** Compares 'HH:mm' of the entry's times with the local time of `now`. */
export function classStatus(entry: Pick<TimetableEntry, 'startTime' | 'endTime'>, now: Date): ClassStatus {
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  if (time < entry.startTime.slice(0, 5)) return 'upcoming'
  if (time < entry.endTime.slice(0, 5)) return 'inProgress'
  return 'finished'
}

/** Today's classes of the student's batches. */
export function useMyClassesToday(now: Date) {
  return useQuery({
    queryKey: ['timetable', 'me'],
    queryFn: () => api<TimetableEntry[]>('/api/timetable/me'),
    select: entries => entriesToday(entries, now),
  })
}
