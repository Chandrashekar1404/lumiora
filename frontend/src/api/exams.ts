import { useQuery } from '@tanstack/react-query'
import { localIsoDate } from '../lib/format'
import { api } from './client'
import type { Schemas } from './contract'
import type { Exam, ExamResult, ExamStatus } from './types'

export const examStatusLabel: Record<ExamStatus, string> = {
  SCHEDULED: 'Scheduled',
  ONGOING: 'Ongoing',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

/** Every exam the signed-in user may see: an admin's organization, a trainer's batches, or a student's own active ones. */
export function useExams() {
  return useQuery({ queryKey: ['exams', 'all'], queryFn: () => api<Exam[]>('/api/exams') })
}

export function createExam(body: Schemas['ExamCreateRequest']): Promise<Exam> {
  return api('/api/exams', { method: 'POST', json: body })
}

/** Fields left out stay as they are. */
export function updateExam(id: number, body: Schemas['ExamUpdateRequest']): Promise<Exam> {
  return api(`/api/exams/${id}`, { method: 'PUT', json: body })
}

export async function setExamActive(id: number, active: boolean): Promise<void> {
  if (active) await updateExam(id, { active: true })
  else await api(`/api/exams/${id}`, { method: 'DELETE' })
}

/** All results of one exam, removed ones included as inactive. */
export function useExamResults(examId: number | null) {
  return useQuery({
    queryKey: ['results', 'exam', examId],
    queryFn: () => api<ExamResult[]>(`/api/results/exam/${examId}`),
    enabled: examId !== null,
  })
}

/** A student's own results, latest exam first. */
export function useMyResults() {
  return useQuery({ queryKey: ['results', 'me'], queryFn: () => api<ExamResult[]>('/api/results/me') })
}

/** The signed-in trainer's or student's exams still to come, soonest first: the same rule as the backend's counter. */
export function useUpcomingExams(today: Date) {
  const from = localIsoDate(today)
  return useQuery({
    queryKey: ['exams', 'me'],
    queryFn: () => api<Exam[]>('/api/exams/me'),
    select: exams =>
      exams
        .filter(e => e.active && e.status === 'SCHEDULED' && e.examDate >= from)
        .sort((a, b) => a.examDate.localeCompare(b.examDate)),
  })
}
