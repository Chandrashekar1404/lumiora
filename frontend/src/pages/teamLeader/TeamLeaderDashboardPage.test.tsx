import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fail, ok, stubApi, type Route } from '../../test/api'
import { leadStats, makeCounselorPerformance, makeLead, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = (routes: Record<string, Route> = {}) => {
  const calls = stubApi({
    '/api/leads?unassigned=true': ok(pageOf([makeLead(), makeLead({ id: 2 })])),
    '/api/leads/stats': ok(leadStats),
    '/api/performance/counselors': ok([
      makeCounselorPerformance({ converted: 2, lost: 1 }),
      makeCounselorPerformance({ counselorId: 22, name: 'Bala Iyer', received: 1, converted: 4, lost: 3, activeMinutes: 45 }),
    ]),
    ...routes,
  })
  renderAt('/team-leader', signedIn('TEAM_LEADER'))
  return calls
}
const kpis = () => within(screen.getByRole('region', { name: 'Key figures' }))
const tile = (label: string) => within(kpis().getByText(label).parentElement!)
const card = (name: string) => within(screen.getByRole('region', { name }))

it('shows the key figures, with a way to the leads nobody has', async () => {
  const calls = start()
  expect(await tile('Leads not assigned').findByRole('link', { name: '2' })).toHaveAttribute('href', '/team-leader/leads?counselorId=none')
  expect(await tile('Open leads').findByText('32')).toBeInTheDocument()
  expect(tile('Follow-ups due').getByRole('link', { name: '3' })).toHaveAttribute('href', '/team-leader/leads?view=due')
  expect(await tile('Conversion rate this month').findByText('60.0%')).toBeInTheDocument()
  expect(calls).toContain('/api/performance/counselors?from=2026-12-01&to=2026-12-16')
})

it('lists counselors by conversions this month, and the pipeline', async () => {
  start()
  const rows = await card('Counselors this month').findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual(['Bala Iyer1 received · 4 converted45 min', 'Anita Counselor6 received · 2 converted3 h 20 min'])
  expect(card('Counselors this month').getByRole('link', { name: 'Performance' })).toHaveAttribute('href', '/team-leader/performance')
  expect(card('Lead pipeline').getByText('New')).toBeInTheDocument()
})

it('has a dash for the conversion rate until a lead is closed, and says when there are no counselors', async () => {
  start({ '/api/performance/counselors': ok([]) })
  expect(await card('Counselors this month').findByText('No counselors yet')).toBeInTheDocument()
  expect(tile('Conversion rate this month').getByText('—')).toBeInTheDocument()
})

it('a card that fails can be tried again without hiding the rest', async () => {
  let broken = true
  start({ '/api/performance/counselors': () => (broken ? fail(500) : ok([makeCounselorPerformance()])) })
  const retry = await card('Counselors this month').findByRole('button', { name: 'Try again' })
  expect(await tile('Open leads').findByText('32')).toBeInTheDocument()
  broken = false
  await userEvent.click(retry)
  expect(await card('Counselors this month').findByText('Anita Counselor')).toBeInTheDocument()
})
