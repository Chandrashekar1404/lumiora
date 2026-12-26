import { useQuery } from '@tanstack/react-query'
import { localIsoDate } from '../lib/format'
import { api } from './client'
import type { Schemas } from './contract'
import type { Assignment, AssignmentStatus, AssignmentSubmission } from './types'

export const assignmentStatusLabel: Record<AssignmentStatus, string> = { OPEN: 'Open', CLOSED: 'Closed' }

/** A trainer's own assignments, or those of a student's batches, earliest due first. Removed ones are left out by the backend. */
export function useAssignments() {
  return useQuery({ queryKey: ['assignments', 'all'], queryFn: () => api<Assignment[]>('/api/assignments') })
}

export function createAssignment(body: Schemas['AssignmentCreateRequest']): Promise<Assignment> {
  return api('/api/assignments', { method: 'POST', json: body })
}

/** Fields left out stay as they are. */
export function updateAssignment(id: number, body: Schemas['AssignmentUpdateRequest']): Promise<Assignment> {
  return api(`/api/assignments/${id}`, { method: 'PUT', json: body })
}

/** For good: the backend refuses every later change to a removed assignment. */
export function removeAssignment(id: number): Promise<void> {
  return api(`/api/assignments/${id}`, { method: 'DELETE' })
}

/** Everything handed in for one assignment, latest first. */
export function useSubmissions(assignmentId: number | null) {
  return useQuery({
    queryKey: ['submissions', 'assignment', assignmentId],
    queryFn: () => api<AssignmentSubmission[]>(`/api/assignment-submissions/assignment/${assignmentId}`),
    enabled: assignmentId !== null,
  })
}

/** What the signed-in student handed in, latest first. */
export function useMySubmissions() {
  return useQuery({ queryKey: ['submissions', 'me'], queryFn: () => api<AssignmentSubmission[]>('/api/assignment-submissions/me') })
}

export function submitAssignment(assignmentId: number, body: Schemas['SubmissionCreateRequest']): Promise<AssignmentSubmission> {
  return api(`/api/assignment-submissions/assignment/${assignmentId}`, { method: 'POST', json: body })
}

/** Replaces the whole answer: a text or link left out is cleared. */
export function resubmit(submissionId: number, body: Schemas['SubmissionUpdateRequest']): Promise<AssignmentSubmission> {
  return api(`/api/assignment-submissions/${submissionId}/resubmit`, { method: 'PUT', json: body })
}

export function gradeSubmission(submissionId: number, body: Schemas['SubmissionGradeRequest']): Promise<AssignmentSubmission> {
  return api(`/api/assignment-submissions/${submissionId}/grade`, { method: 'PUT', json: body })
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
