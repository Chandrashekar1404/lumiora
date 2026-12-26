import type { Exam, ExamStatus } from '../../api/types'
import type { BadgeStatus } from '../../components/ui'

export const examBadge: Record<ExamStatus, BadgeStatus> = { SCHEDULED: 'neutral', ONGOING: 'accent', COMPLETED: 'success', CANCELLED: 'danger' }

/** Exams from today on, soonest first. `today` is 'YYYY-MM-DD'. */
export function upcomingExams(exams: Exam[], today: string): Exam[] {
  return exams.filter(e => e.examDate >= today).sort((a, b) => a.examDate.localeCompare(b.examDate))
}

/** What comes next on top, then the past from the latest back. */
export function examsInOrder(exams: Exam[], today: string): Exam[] {
  return [...upcomingExams(exams, today), ...exams.filter(e => e.examDate < today).sort((a, b) => b.examDate.localeCompare(a.examDate))]
}
