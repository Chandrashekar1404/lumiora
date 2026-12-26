import { ROLES } from '../auth/roles'
import { navFor } from './nav'

it('the admin menu has the Figma groups in order', () => {
  expect(navFor('ADMIN').map(g => g.label)).toEqual([undefined, 'Admissions', 'Academics', 'Finance', 'Organization'])
})

it('the admin menu has the Figma entries in order', () => {
  const labels = navFor('ADMIN').flatMap(g => g.items.map(i => i.label))
  expect(labels).toEqual([
    'Dashboard',
    'Leads',
    'Courses & batches', 'Enrollments', 'Timetable', 'Attendance', 'Exams & results', 'Certificates',
    'Fees & payments', 'Reports',
    'Users', 'Performance', 'Audit log',
  ])
})

it('the admin menu counts new leads and overdue fees', () => {
  const items = navFor('ADMIN').flatMap(g => g.items)
  expect(items.find(i => i.label === 'Leads')?.count).toBe('newLeads')
  expect(items.find(i => i.label === 'Fees & payments')?.count).toBe('overdueFees')
})

it.each([
  ['TEAM_LEADER', ['Dashboard', 'Leads', 'Courses & batches', 'Performance']],
  ['TRAINER_QUALITY_MANAGER', ['Dashboard', 'Courses & batches', 'Timetable', 'Performance']],
] as const)('the %s menu has only their work', (role, labels) => {
  expect(navFor(role).flatMap(g => g.items.map(i => i.label))).toEqual(labels)
})

it.each(ROLES)('%s menu starts with the dashboard and has no duplicate paths', role => {
  const items = navFor(role).flatMap(g => g.items)
  expect(items[0]).toMatchObject({ label: 'Dashboard', path: '' })
  const paths = items.map(i => i.path)
  expect(new Set(paths).size).toBe(paths.length)
})
