import { screen, within } from '@testing-library/react'
import { collectionTrend } from '../../api/accountant'
import { fail, ok, stubApi, type Reply } from '../../test/api'
import { renderAt, signedIn } from '../../test/renderApp'

const summary = { totalPaid: 43000, totalBalance: 18000, overdueAmount: 12000, overdueFeeAccounts: 1 }
const monthlyCollections = [
  { year: 2026, month: 9, amount: 33000 },
  { year: 2026, month: 10, amount: 10000 },
]
const page = (content: object[], totalElements = content.length) =>
  ok({ content, page: 0, size: 5, totalElements, totalPages: 1, first: true, last: true })

function open(overrides: Record<string, Reply> = {}) {
  stubApi({
    '/api/dashboard/me': ok({ role: 'ACCOUNTANT', unreadNotifications: 0, accountant: summary }),
    '/api/dashboard/finance': ok({ summary, monthlyCollections }),
    '/api/fees?overdue=true&size=5': page([]),
    '/api/payments': page([]),
    ...overrides,
  })
  renderAt('/accountant', signedIn('ACCOUNTANT'))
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

it('fills months without payments and crosses the year in order', () => {
  const trend = collectionTrend(
    [{ year: 2026, month: 11, amount: 300 }, { year: 2027, month: 1, amount: 500 }],
    new Date(2027, 0, 10),
  )
  expect(trend.map(m => m.label)).toEqual(['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan'])
  expect(trend.map(m => m.amount)).toEqual([0, 0, 0, 300, 0, 500])
  expect(trend.filter(m => m.current).map(m => m.label)).toEqual(['Jan'])
})

it('shows the key figures, with zero for a month without payments', async () => {
  open()
  expect(await tile('Collected this month').findByText('₹0')).toBeInTheDocument()
  expect(tile('Collected in total').getByText('₹43,000')).toBeInTheDocument()
  expect(tile('Still to collect').getByText('₹18,000')).toBeInTheDocument()
  expect(tile('Overdue fees').getByText('₹12,000')).toBeInTheDocument()
  expect(screen.getByText('Wednesday, 16 December 2026 · 1 fee account overdue')).toBeInTheDocument()
})

it('charts the last 6 months of collections', async () => {
  open()
  const chart = await card('Collections').findByRole('img')
  expect(chart).toHaveAccessibleName('Collections per month: Jul ₹0, Aug ₹0, Sep ₹33,000, Oct ₹10,000, Nov ₹0, Dec ₹0')
  expect(card('Collections').getByText('Last 6 months · ₹43,000')).toBeInTheDocument()
})

it('lists overdue fees with the balance', async () => {
  open({
    '/api/fees?overdue=true&size=5': page(
      [{ id: 1, studentName: 'Ananya Reddy', batchName: 'Batch 14', dueDate: '2026-12-01', balanceAmount: 12000 }],
      8,
    ),
  })
  const rows = await card('Overdue fees').findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual(['Ananya ReddyBatch 14 · due 1 Dec 2026₹12,000'])
  expect(card('Overdue fees').getByText('8 fee accounts')).toBeInTheDocument()
})

it('a new institute sees empty cards', async () => {
  open({ '/api/dashboard/finance': ok({ summary: { ...summary, totalPaid: 0, overdueFeeAccounts: 0 }, monthlyCollections: [] }) })
  expect(await screen.findByText('No overdue fees')).toBeInTheDocument()
  expect(await screen.findByText('No payments yet')).toBeInTheDocument()
  expect(await card('Collections').findByText('Last 6 months · ₹0')).toBeInTheDocument()
  expect(document.body.innerHTML).not.toContain('NaN')
})

it('a failing fees call breaks only its own card', async () => {
  open({ '/api/fees?overdue=true&size=5': fail(500) })
  expect(await card('Overdue fees').findByText("Couldn't load this.")).toBeInTheDocument()
  expect(await tile('Still to collect').findByText('₹18,000')).toBeInTheDocument()
})

it('links to fees and payments', async () => {
  open()
  expect(await card('Overdue fees').findByRole('link', { name: 'All overdue' })).toHaveAttribute('href', '/accountant/fees?status=OVERDUE')
  expect(card('Recent payments').getByRole('link')).toHaveAttribute('href', '/accountant/fees/payments')
})
