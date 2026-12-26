import { useQuery } from '@tanstack/react-query'
import type {
  DayOfWeek, EnrollmentReport, Exam, FinanceDashboard, PageResponse, Payment, Role, RoleDashboard, TimetableEntry,
} from './types'
import { api } from './client'
import type { NavCountKey } from '../shell/nav'
import { localIsoDate, monthRanges } from '../lib/format'

/** The signed-in user's own dashboard. The shell and the dashboard page share this one request. */
export function useMyDashboard() {
  return useQuery({ queryKey: ['dashboard', 'me'], queryFn: () => api<RoleDashboard>('/api/dashboard/me') })
}

export function useFinanceDashboard(enabled = true) {
  return useQuery({
    queryKey: ['dashboard', 'finance'],
    queryFn: () => api<FinanceDashboard>('/api/dashboard/finance'),
    enabled,
  })
}

/** Numbers shown next to menu entries. They come from the dashboard replies the pages use anyway. */
export function useNavCounts(role: Role): Partial<Record<NavCountKey, number>> {
  const isAdmin = role === 'ADMIN'
  const me = useMyDashboard()
  const finance = useFinanceDashboard(isAdmin)
  const data = me.data
  return {
    newLeads: (data?.admin?.leadsByStatus ?? data?.counselor?.byStatus)?.NEW,
    overdueFees: (finance.data?.summary ?? data?.accountant)?.overdueFeeAccounts,
  }
}

export type MonthCount = { label: string; count: number; current: boolean }

/** New enrollments in each of the last 6 calendar months, oldest first. One report call per month. */
export function useEnrollmentTrend(today: Date) {
  return useQuery({
    queryKey: ['reports', 'enrollments-trend', localIsoDate(today)],
    queryFn: () =>
      Promise.all(
        monthRanges(today, 6).map(async ({ label, from, to, current }): Promise<MonthCount> => {
          const report = await api<EnrollmentReport>(`/api/reports/enrollments?fromDate=${from}&toDate=${to}`)
          return { label, count: report.totalEnrollments, current }
        }),
      ),
  })
}

/** The timetable keeps the classes of batches that were completed or cancelled. */
export function isBatchOver(entry: Pick<TimetableEntry, 'batchStatus'>): boolean {
  return entry.batchStatus === 'COMPLETED' || entry.batchStatus === 'CANCELLED'
}

// Date.getDay(): 0 is Sunday.
const DAYS: DayOfWeek[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']

/** Today's classes, earliest first: active entries of batches that are running on the local day of `now`. */
export function entriesToday(entries: TimetableEntry[], now: Date): TimetableEntry[] {
  const weekday = DAYS[now.getDay()]
  const day = localIsoDate(now)
  return entries
    .filter(e => e.active && e.dayOfWeek === weekday && !isBatchOver(e))
    .filter(e => e.batchStartDate <= day && day <= e.batchEndDate)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
}

/** Today's active timetable entries, earliest first. The backend scopes the list to the admin's organization. */
export function useTodaysClasses(now: Date) {
  return useQuery({
    queryKey: ['timetable', 'all'],
    queryFn: () => api<TimetableEntry[]>('/api/timetable'),
    select: entries => entriesToday(entries, now),
  })
}

export type ClassStatus = 'upcoming' | 'inProgress' | 'finished'

/** Compares 'HH:mm' of the entry's times with the local time of `now`. */
export function classStatus(entry: Pick<TimetableEntry, 'startTime' | 'endTime'>, now: Date): ClassStatus {
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  if (time < entry.startTime.slice(0, 5)) return 'upcoming'
  if (time < entry.endTime.slice(0, 5)) return 'inProgress'
  return 'finished'
}

/** The 5 latest payments (the backend sorts by payment date, newest first). */
export function useRecentPayments() {
  return useQuery({
    queryKey: ['payments', 'recent'],
    queryFn: () => api<PageResponse<Payment>>('/api/payments?size=5'),
    select: page => page.content,
  })
}

/** How many successful payments were recorded today. */
export function usePaymentsTodayCount(today: Date) {
  const d = localIsoDate(today)
  return useQuery({
    queryKey: ['payments', 'today', d],
    queryFn: () => api<PageResponse<Payment>>(`/api/payments?from=${d}&to=${d}&status=SUCCESS&size=1`),
    select: page => page.totalElements,
  })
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
