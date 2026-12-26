import { screen, within } from '@testing-library/react'
import type { LeadStats } from '../../api/types'
import { fail, ok, stubApi, type Reply } from '../../test/api'
import { leadStats } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

const me = (extra: Partial<LeadStats> = {}) =>
  ok({ role: 'COUNSELOR', unreadNotifications: 0, counselor: { ...leadStats, ...extra } })

const lead = (id: number, firstName: string, followUpDate: string, extra: object = {}) => ({
  id, firstName, lastName: 'Rao', phone: '9000000001', courseName: 'Java Full Stack', followUpDate, status: 'FOLLOW_UP', ...extra,
})

const page = (content: object[], totalElements = content.length) =>
  ok({ content, page: 0, size: 5, totalElements, totalPages: 1, first: true, last: true })

function open(overrides: Record<string, Reply> = {}) {
  stubApi({ '/api/dashboard/me': me(), '/api/leads/follow-ups?size=5': page([]), ...overrides })
  renderAt('/counselor', signedIn('COUNSELOR'))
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

it('shows the key figures and the follow-ups due', async () => {
  open()
  expect(await tile('Leads').findByText('40')).toBeInTheDocument()
  expect(tile('New leads').getByText('6')).toBeInTheDocument()
  expect(tile('Follow-ups due').getByText('3')).toBeInTheDocument()
  expect(tile('Conversion rate').getByText('62.5%')).toBeInTheDocument()
  expect(screen.getByText('Wednesday, 16 December 2026 · 3 follow-ups due')).toBeInTheDocument()
})

it('shows a dash for the conversion rate while no lead is closed', async () => {
  open({ '/api/dashboard/me': me({ byStatus: { NEW: 6, CONVERTED: 0, LOST: 0 }, conversionRate: 0, followUpsDue: 1 }) })
  expect(await tile('Conversion rate').findByText('—')).toBeInTheDocument()
  expect(screen.getByText('Wednesday, 16 December 2026 · 1 follow-up due')).toBeInTheDocument()
})

it('shows 0.0% when leads were closed and none converted', async () => {
  open({ '/api/dashboard/me': me({ byStatus: { LOST: 4 }, conversionRate: 0 }) })
  expect(await tile('Conversion rate').findByText('0.0%')).toBeInTheDocument()
})

it('lists follow-ups with who, what and how late', async () => {
  open({
    '/api/leads/follow-ups?size=5': page(
      [lead(1, 'Vikram', '2026-12-10'), lead(2, 'Asha', '2026-12-16', { lastName: null, courseName: null })],
      9,
    ),
  })
  const rows = await card('Follow-ups due').findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual([
    'Vikram RaoJava Full Stack · 9000000001Overdue',
    'AshaNo course chosen · 9000000001Today',
  ])
  expect(card('Follow-ups due').getByText('9 leads')).toBeInTheDocument()
})

it("shows the counselor's own pipeline without a second conversion figure", async () => {
  open()
  const rows = await card('Lead pipeline').findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual(['New6', 'Contacted10', 'Interested8', 'Follow-up8', 'Converted5'])
  expect(card('Lead pipeline').getByText('Your leads')).toBeInTheDocument()
  expect(screen.queryByText(/of leads converted/)).not.toBeInTheDocument()
})

it('a new counselor sees empty cards', async () => {
  open({ '/api/dashboard/me': me({ totalLeads: 0, byStatus: { NEW: 0 }, followUpsDue: 0, conversionRate: 0 }) })
  expect(await screen.findByText('No leads yet')).toBeInTheDocument()
  expect(await screen.findByText('No follow-ups due')).toBeInTheDocument()
  expect(screen.getByText('Wednesday, 16 December 2026')).toBeInTheDocument()
})

it('a failing follow-ups call breaks only its own card', async () => {
  open({ '/api/leads/follow-ups?size=5': fail(500) })
  expect(await card('Follow-ups due').findByText("Couldn't load this.")).toBeInTheDocument()
  expect(tile('Leads').getByText('40')).toBeInTheDocument()
})

it('links to the leads page', async () => {
  open()
  expect(await card('Follow-ups due').findByRole('link')).toHaveAttribute('href', '/counselor/leads?view=due')
  expect(card('Lead pipeline').getByRole('link')).toHaveAttribute('href', '/counselor/leads')
})

it('shows their own active time this month, latest day first', async () => {
  open({
    '/api/performance/counselors/1/activity?from=2026-12-01&to=2026-12-16': ok([
      { date: '2026-12-15', minutes: 90, firstAt: '2026-12-15T09:00:00', lastAt: '2026-12-15T17:00:00' },
      { date: '2026-12-16', minutes: 35, firstAt: '2026-12-16T09:00:00', lastAt: '2026-12-16T10:00:00' },
    ]),
  })
  expect(await card('Your active time').findByText('This month · 2 h 5 min')).toBeInTheDocument()
  expect(card('Your active time').getAllByRole('listitem')[0]).toHaveTextContent('16 Dec 2026, 09:00 to 10:0035 min')
})
