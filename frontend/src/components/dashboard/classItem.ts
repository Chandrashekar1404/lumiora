import type { TimetableEntry } from '../../api/types'
import type { ClassItem } from './ClassList'

/** A timetable entry as a row of today's classes. */
export function classItem(c: TimetableEntry): ClassItem {
  return {
    id: c.id,
    startTime: c.startTime,
    endTime: c.endTime,
    title: `${c.courseName ?? c.batchName} · ${c.batchName}`,
    detail: `${c.trainerName ?? 'No trainer'} · ${c.room ?? 'No room'}`,
  }
}
