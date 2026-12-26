import { useQuery } from '@tanstack/react-query'
import { localIsoDate } from '../lib/format'
import { api } from './client'
import { entriesToday } from './dashboard'
import type { Assignment, AssignmentSubmission, TimetableEntry } from './types'

/** Today's classes of the student's batches. The backend also returns entries of batches that have ended. */
export function useMyClassesToday(now: Date) {
  return useQuery({
    queryKey: ['timetable', 'me'],
    queryFn: () => api<TimetableEntry[]>('/api/timetable/me'),
    select: entries =>
      entriesToday(entries, now).filter(e => e.batchStatus !== 'COMPLETED' && e.batchStatus !== 'CANCELLED'),
  })
}

/**
 * Open assignments without a submission, earliest due first. Both lists load
 * as one query: without the submissions, handed-in work would look missing.
 */
export function useAssignmentsToSubmit() {
  return useQuery({
    queryKey: ['assignments', 'to-submit'],
    queryFn: async () => {
      const [assignments, submissions] = await Promise.all([
        api<Assignment[]>('/api/assignments/me'),
        api<AssignmentSubmission[]>('/api/assignment-submissions/me'),
      ])
      const submitted = new Set(submissions.map(s => s.assignmentId))
      return assignments
        .filter(a => a.status === 'OPEN' && !submitted.has(a.id))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    },
  })
}

export type DueState = 'overdue' | 'today' | 'later'

/** `dueDate` is a date-time without a zone, which `new Date` reads as local time. */
export function dueState(dueDate: string, now: Date): DueState {
  if (new Date(dueDate) < now) return 'overdue'
  return dueDate.slice(0, 10) === localIsoDate(now) ? 'today' : 'later'
}
