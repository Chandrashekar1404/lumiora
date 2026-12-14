import type { Role } from '../api/types'

export const ROLES: Role[] = ['SUPER_ADMIN', 'ADMIN', 'TRAINER', 'STUDENT', 'COUNSELOR', 'ACCOUNTANT']

const homes: Record<Role, string> = {
  SUPER_ADMIN: '/super-admin',
  ADMIN: '/admin',
  TRAINER: '/trainer',
  STUDENT: '/student',
  COUNSELOR: '/counselor',
  ACCOUNTANT: '/accountant',
}

const labels: Record<Role, string> = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  TRAINER: 'Trainer',
  STUDENT: 'Student',
  COUNSELOR: 'Counselor',
  ACCOUNTANT: 'Accountant',
}

/** Where each role lands after signing in. */
export function roleHome(role: Role): string {
  return homes[role]
}

export function roleLabel(role: Role): string {
  return labels[role]
}
