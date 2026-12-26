import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { fail, ok, stubApi, type Route } from '../../test/api'
import { makeCounselorPerformance, makeTrainerPerformance } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const anita = makeCounselorPerformance()
const bala = makeCounselorPerformance({
  counselorId: 22, name: 'Bala Iyer', active: false, openLeads: 0, overdueFollowUps: 0, received: 9, converted: 0, lost: 0, conversionRate: null, activeMinutes: 0,
})
const asha = makeTrainerPerformance()
const dev = makeTrainerPerformance({ trainerId: 8, name: 'Dev Rao', activeBatches: 5, classesRecorded: 0, attendancePercentage: null, averageResult: null })

const start = (role: Role, path = '/performance', routes: Record<string, Route> = {}) => {
  const calls = stubApi({
    '/api/performance/counselors': ok([anita, bala]),
    '/api/performance/trainers': ok([asha, dev]),
    '/api/performance/counselors/21/activity': ok([
      { date: '2026-12-24', minutes: 140, firstAt: '2026-12-24T09:58:00', lastAt: '2026-12-24T18:05:00' },
      { date: '2026-12-26', minutes: 60, firstAt: '2026-12-26T09:00:00', lastAt: '2026-12-26T10:00:00' },
    ]),
    ...routes,
  })
  renderAt(`${roleHome(role)}${path}`, signedIn(role))
  return calls
}
const names = () => screen.getAllByRole('row').slice(1).map(row => row.querySelector('td')!.textContent)
const cells = (name: string) => within(screen.getByText(name).closest('tr')!).getAllByRole('cell').map(c => c.textContent).slice(1)
const sortBy = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('shows a team leader each counselor this month, with a dash when there is nothing to measure', async () => {
  const calls = start('TEAM_LEADER')
  await screen.findByText('Anita Counselor')
  expect(calls).toContain('/api/performance/counselors?from=2026-12-01&to=2026-12-26')
  expect(cells('Anita Counselor')).toEqual(['4', '1', '6', '2', '1', '66.7%', '3 h 20 min'])
  expect(cells('Bala Iyer')).toEqual(['0', '0', '9', '0', '0', '—', '0 min'])
  expect(within(screen.getByText('Bala Iyer').closest('td')!).getByText('Inactive')).toBeInTheDocument()
  expect(screen.getByText(/Calls and meetings outside Lumiora aren't counted/)).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Performance' })).not.toBeInTheDocument()
})

it('shows a trainer quality manager each trainer', async () => {
  start('TRAINER_QUALITY_MANAGER')
  await screen.findByText('Asha Reddy')
  expect(cells('Asha Reddy')).toEqual(['2', '25', '3', '12', '87.5%', '72.3%'])
  expect(cells('Dev Rao')).toEqual(['5', '25', '3', '0', '—', '—'])
  expect(screen.getByText(/Classes count for whoever recorded the attendance/)).toBeInTheDocument()
})

it('sorts by a column, highest first, then the other way round, with dashes always last', async () => {
  start('TEAM_LEADER')
  await screen.findByText('Anita Counselor')
  await sortBy('Received')
  expect(names()[0]).toContain('Bala Iyer')
  expect(screen.getByRole('columnheader', { name: 'Received' })).toHaveAttribute('aria-sort', 'descending')
  await sortBy('Received')
  expect(names()[0]).toContain('Anita Counselor')
  await sortBy('Conversion')
  expect(names()[0]).toContain('Anita Counselor')
  await sortBy('Conversion')
  expect(names()[0]).toContain('Anita Counselor')
  expect(screen.getByTestId('where')).toHaveAttribute('data-search', '?sort=conversion')
})

it('an admin switches between counselors and trainers and keeps the period', async () => {
  const calls = start('ADMIN', '/performance?period=last-month&sort=received')
  await screen.findByText('Anita Counselor')
  expect(calls).toContain('/api/performance/counselors?from=2026-11-01&to=2026-11-30')
  await userEvent.click(within(screen.getByRole('navigation', { name: 'Performance' })).getByRole('link', { name: 'Trainers' }))
  await screen.findByText('Asha Reddy')
  expect(calls).toContain('/api/performance/trainers?from=2026-11-01&to=2026-11-30')
})

it('asks for both days of a custom period, in order and at most 366 days', async () => {
  const calls = start('TEAM_LEADER', '/performance?period=custom')
  expect(screen.getByText('Choose the first and last day.')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2025-01-01' } })
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2024-12-31' } })
  expect(screen.getByLabelText('To')).toHaveAccessibleDescription('The end is before the start')
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-01-02' } })
  expect(screen.getByLabelText('To')).toHaveAccessibleDescription('Choose at most 366 days')
  expect(calls.some(c => c.startsWith('/api/performance'))).toBe(false)
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-01-01' } })
  await screen.findByText('Anita Counselor')
  expect(calls).toContain('/api/performance/counselors?from=2025-01-01&to=2026-01-01')
})

it("opens a counselor's active time per day, newest first", async () => {
  start('TEAM_LEADER')
  await userEvent.click(await screen.findByRole('button', { name: 'Active time of Anita Counselor' }))
  const dialog = within(screen.getByRole('dialog'))
  const days = (await dialog.findAllByRole('listitem')).map(li => li.textContent)
  expect(days).toEqual(['26 Dec 2026, 09:00 to 10:001 h', '24 Dec 2026, 09:58 to 18:052 h 20 min'])
})

it('says so when nothing could be loaded, and when a counselor was never active', async () => {
  start('TEAM_LEADER', '/performance', { '/api/performance/counselors?': fail(500) })
  expect(await screen.findByText("Couldn't load this.")).toBeInTheDocument()
})

it('a counselor who was never active has an empty list', async () => {
  start('TEAM_LEADER', '/performance', { '/api/performance/counselors/22/activity': ok([]) })
  await userEvent.click(await screen.findByRole('button', { name: 'Active time of Bala Iyer' }))
  expect(await screen.findByText('No active time in this period')).toBeInTheDocument()
})
