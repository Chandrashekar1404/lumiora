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

/** A page remembered while signed out, as React Router's location state holds it. */
export type ReturnTo = { pathname: string; search?: string }

/** Where to go after signing in: the remembered page, unless it belongs to another role. */
export function landingPath(role: Role, from?: ReturnTo): string {
  if (!from) return homes[role]
  const owner = ROLES.find(r => from.pathname === homes[r] || from.pathname.startsWith(`${homes[r]}/`))
  if (owner && owner !== role) return homes[role]
  return `${from.pathname}${from.search ?? ''}`
}

export function roleLabel(role: Role): string {
  return labels[role]
}
