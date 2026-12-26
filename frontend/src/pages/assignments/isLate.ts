import type { Assignment, AssignmentSubmission } from '../../api/types'

/** By the times, because a graded submission no longer carries the status "late". */
export function isLate(submission: AssignmentSubmission, assignment: Pick<Assignment, 'dueDate'>): boolean {
  return submission.status === 'LATE' || new Date(submission.submittedAt) > new Date(assignment.dueDate)
}
