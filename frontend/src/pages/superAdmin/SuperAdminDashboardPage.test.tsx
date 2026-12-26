import { screen, within } from '@testing-library/react'
import { fail, ok, stubApi, type Reply } from '../../test/api'
import { overview } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

const platform = { ...overview, scopeType: 'PLATFORM', organizationId: null, totalOrganizations: 3, totalStudents: 7, totalTrainers: 4 }

const entry = (id: number, action: string, extra: object = {}) => ({
  id, action, entityType: 'User', actorEmail: 'admin@lumiora.com', createdAt: '2026-12-26T10:53:12.802565', ...extra,
})
const org = (id: number, extra: object = {}) => ({ id, name: `Institute ${id}`, code: `LUM00${id}`, active: true, ...extra })
const page = (content: object[]) =>
  ok({ content, page: 0, size: 5, totalElements: content.length, totalPages: 1, first: true, last: true })

function open(overrides: Record<string, Reply> = {}) {
  stubApi({
    '/api/dashboard/me': ok({ role: 'SUPER_ADMIN', unreadNotifications: 0, admin: platform }),
    '/api/dashboard/finance': ok({ summary: { totalPaid: 43000, overdueFeeAccounts: 9 }, monthlyCollections: [] }),
    '/api/reports/enrollments': ok({ totalEnrollments: 2 }),
    '/api/audit-logs?size=5': page([]),
    '/api/organizations': ok([]),
    ...overrides,
  })
  renderAt('/super-admin', signedIn('SUPER_ADMIN'))
}

const kpis = () => within(screen.getByRole('region', { name: 'Key figures' }))
const tile = (label: string) => within(kpis().getByText(label).parentElement!)
const card = (name: string) => within(screen.getByRole('region', { name }))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('shows the platform figures', async () => {
  open()
  expect(await tile('Active organizations').findByText('3')).toBeInTheDocument()
  expect(tile('Students').getByText('7')).toBeInTheDocument()
  expect(tile('Trainers').getByText('4')).toBeInTheDocument()
  expect(await tile('Fees collected').findByText('₹43,000')).toBeInTheDocument()
  expect(await card('Enrollments').findByText('Last 6 months · 12 new students')).toBeInTheDocument()
})

it('lists recent activity in plain words', async () => {
  open({
    '/api/audit-logs?size=5': page([
      entry(1, 'LOGIN'),
      entry(2, 'LOGIN_FAILED', { actorEmail: null }),
      entry(3, 'SOMETHING_NEW', { entityType: null }),
    ]),
  })
  const rows = await card('Recent activity').findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual([
    'Signed in · Useradmin@lumiora.com · 26 Dec, 10:53',
    'Failed sign-in · UserUnknown user · 26 Dec, 10:53',
    'SOMETHING_NEWadmin@lumiora.com · 26 Dec, 10:53',
  ])
})

it('shows the first 5 organizations and how many there are', async () => {
  open({ '/api/organizations': ok([org(1), org(2, { active: false }), org(3), org(4), org(5), org(6)]) })
  expect(await card('Organizations').findByText('6 organizations')).toBeInTheDocument()
  expect(card('Organizations').getAllByRole('row')).toHaveLength(6) // header + 5
  expect(card('Organizations').getByText('LUM001')).toHaveClass('font-mono')
  const second = within(card('Organizations').getByText('Institute 2').closest('tr')!)
  expect(second.getByText('Inactive')).toBeInTheDocument()
})

it('a new platform sees empty cards', async () => {
  open()
  expect(await screen.findByText('No activity yet')).toBeInTheDocument()
  expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
})

it.each([
  ['Recent activity', '/api/audit-logs?size=5'],
  ['Organizations', '/api/organizations'],
])('a failing call breaks only the %s card', async (name, path) => {
  open({ [path]: fail(500) })
  expect(await card(name).findByText("Couldn't load this.")).toBeInTheDocument()
  expect(await tile('Students').findByText('7')).toBeInTheDocument()
})

it('links to the matching pages', async () => {
  open()
  expect(await card('Recent activity').findByRole('link')).toHaveAttribute('href', '/super-admin/audit-log')
  expect(card('Organizations').getByRole('link')).toHaveAttribute('href', '/super-admin/organizations')
})
