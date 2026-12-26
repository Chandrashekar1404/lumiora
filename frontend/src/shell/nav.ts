import {
  Award, BookOpen, Building2, CalendarDays, ChartColumn, ClipboardCheck, FileText, FolderOpen,
  GraduationCap, LayoutDashboard, NotebookPen, Shield, TrendingUp, UserPlus, Users, Wallet, type LucideIcon,
} from 'lucide-react'
import type { Role } from '../api/types'

export type NavCountKey = 'newLeads' | 'overdueFees'

/** `path` is relative to the role's home; '' is the dashboard. */
export type NavItem = { label: string; path: string; icon: LucideIcon; count?: NavCountKey }

export type NavGroup = { label?: string; items: NavItem[] }

const dashboard: NavItem = { label: 'Dashboard', path: '', icon: LayoutDashboard }

const item = {
  leads: { label: 'Leads', path: 'leads', icon: UserPlus },
  courses: { label: 'Courses & batches', path: 'courses', icon: BookOpen },
  enrollments: { label: 'Enrollments', path: 'enrollments', icon: GraduationCap },
  timetable: { label: 'Timetable', path: 'timetable', icon: CalendarDays },
  attendance: { label: 'Attendance', path: 'attendance', icon: ClipboardCheck },
  exams: { label: 'Exams & results', path: 'exams', icon: FileText },
  certificates: { label: 'Certificates', path: 'certificates', icon: Award },
  fees: { label: 'Fees & payments', path: 'fees', icon: Wallet },
  reports: { label: 'Reports', path: 'reports', icon: ChartColumn },
  performance: { label: 'Performance', path: 'performance', icon: TrendingUp },
  users: { label: 'Users', path: 'users', icon: Users },
  auditLog: { label: 'Audit log', path: 'audit-log', icon: Shield },
  organizations: { label: 'Organizations', path: 'organizations', icon: Building2 },
  assignments: { label: 'Assignments', path: 'assignments', icon: NotebookPen },
  materials: { label: 'Materials', path: 'materials', icon: FolderOpen },
} satisfies Record<string, NavItem>

const menus: Record<Role, NavGroup[]> = {
  ADMIN: [
    { label: 'Admissions', items: [{ ...item.leads, count: 'newLeads' }] },
    {
      label: 'Academics',
      items: [item.courses, item.enrollments, item.timetable, item.attendance, item.exams, item.certificates],
    },
    { label: 'Finance', items: [{ ...item.fees, count: 'overdueFees' }, item.reports] },
    { label: 'Organization', items: [item.users, item.performance, item.auditLog] },
  ],
  SUPER_ADMIN: [
    { label: 'Platform', items: [item.organizations, item.users, item.auditLog] },
    { label: 'Insights', items: [item.reports] },
  ],
  TEAM_LEADER: [{ label: 'Admissions', items: [item.leads, item.courses, item.performance] }],
  TRAINER_QUALITY_MANAGER: [{ label: 'Academics', items: [item.courses, item.timetable, item.performance] }],
  TRAINER: [
    { label: 'Teaching', items: [item.timetable, item.attendance, item.assignments, item.exams, item.materials] },
  ],
  STUDENT: [
    {
      label: 'Learning',
      items: [item.timetable, item.attendance, item.assignments, item.exams, item.materials, item.certificates],
    },
    { label: 'Finance', items: [{ ...item.fees, label: 'Fees' }] },
  ],
  COUNSELOR: [{ label: 'Admissions', items: [{ ...item.leads, count: 'newLeads' }, item.courses] }],
  ACCOUNTANT: [{ label: 'Finance', items: [{ ...item.fees, count: 'overdueFees' }, item.reports] }],
}

export function navFor(role: Role): NavGroup[] {
  return [{ items: [dashboard] }, ...menus[role]]
}
