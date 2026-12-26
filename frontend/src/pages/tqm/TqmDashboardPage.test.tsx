import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fail, ok, stubApi, type Route } from '../../test/api'
import { makeBatch, makeClass, makeTrainerPerformance, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 14, 9, 0)) // a Monday
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = (routes: Record<string, Route> = {}) => {
  const calls = stubApi({
    '/api/batches?unassigned=true': ok(pageOf([makeBatch()])),
    '/api/performance/trainers': ok([
      makeTrainerPerformance({ classesRecorded: 4 }),
      makeTrainerPerformance({ trainerId: 8, name: 'Dev Rao', activeBatches: 1, submissionsToGrade: 2, classesRecorded: 9, attendancePercentage: null }),
    ]),
    '/api/timetable': ok([makeClass()]),
    ...routes,
  })
  renderAt('/tqm', signedIn('TRAINER_QUALITY_MANAGER'))
  return calls
}
const kpis = () => within(screen.getByRole('region', { name: 'Key figures' }))
const tile = (label: string) => within(kpis().getByText(label).parentElement!)
const card = (name: string) => within(screen.getByRole('region', { name }))

it('shows the key figures, with a way to the batches that need a trainer', async () => {
  const calls = start()
  expect(await tile('Batches without a trainer').findByRole('link', { name: '1' })).toHaveAttribute('href', '/tqm/courses/batches?trainerId=none')
  expect(await tile('Batches being taught').findByText('3')).toBeInTheDocument()
  expect(tile('Classes recorded this month').getByText('13')).toBeInTheDocument()
  expect(tile('Submissions to grade').getByText('5')).toBeInTheDocument()
  expect(calls).toContain('/api/performance/trainers?from=2026-12-01&to=2026-12-14')
})

it("lists trainers by classes this month, and today's classes", async () => {
  start()
  const rows = await card('Trainers this month').findAllByRole('listitem')
  expect(rows.map(r => r.textContent)).toEqual(['Dev Rao9 classes recorded · 1 active batch—', 'Asha Reddy4 classes recorded · 2 active batches87.5%'])
  expect(await card("Today's classes").findByText('Full Stack Java · Morning Batch')).toBeInTheDocument()
})

it('a card that fails can be tried again without hiding the rest', async () => {
  let broken = true
  start({ '/api/performance/trainers': () => (broken ? fail(500) : ok([makeTrainerPerformance()])) })
  const retry = await card('Trainers this month').findByRole('button', { name: 'Try again' })
  expect(await card("Today's classes").findByText('Full Stack Java · Morning Batch')).toBeInTheDocument()
  broken = false
  await userEvent.click(retry)
  expect(await card('Trainers this month').findByText('Asha Reddy')).toBeInTheDocument()
})
