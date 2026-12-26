import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeCourse, makeTrainerPerformance, makeUser, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'
import { localIsoDate } from '../../lib/format'

afterEach(() => vi.unstubAllGlobals())

const morning = makeBatch()

const start = async (routes: Record<string, Route> = {}, path = '/admin/courses/batches', role: Role = 'ADMIN') => {
  const calls = stubApi({
    '/api/batches': ok(pageOf([morning])),
    '/api/courses': ok(pageOf([makeCourse(), makeCourse({ id: 2, name: 'Data Analytics' })])),
    '/api/trainers': ok(pageOf([makeUser()])),
    ...routes,
  })
  renderAt(path, signedIn(role))
  await screen.findByRole('table')
  await waitFor(() => expect(screen.getAllByRole('row').length).toBeGreaterThan(1))
  return calls
}
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const optionsLoaded = () => waitFor(() => expect(dialog().getByRole('option', { name: 'Asha Reddy' })).toBeInTheDocument())

const fillNew = async () => {
  await click('Add batch')
  await optionsLoaded()
  put('Name', 'Evening Batch')
  put('Code', 'eve-1')
  put('Course', '2')
  put('Start date', '2099-01-05')
  put('End date', '2099-04-30')
  put('Start time', '18:00')
  put('End time', '20:00')
  put('Seats', '25')
}

it('lists batches with dates, times, trainer and seats, and sends the filters', async () => {
  const calls = await start({
    '/api/batches': ok(pageOf([morning, makeBatch({ id: 2, name: 'Full One', trainerId: null, trainerName: null, enrolledCount: 20, availableSeats: 0, status: 'ONGOING' }), makeBatch({ id: 3, name: 'Off', active: false })])),
  }, '/admin/courses/batches?search=m&courseId=2&status=ONGOING&page=2')
  expect(calls).toContain('/api/batches?search=m&courseId=2&status=ONGOING&page=1&size=20')
  const row = (name: string) => within(screen.getByText(name).closest('tr')!)
  for (const text of ['JAVA-M1 · Full Stack Java', '5 Jan 2027 to 30 Apr 2027', '10:00 to 13:00', 'Asha Reddy', '12 of 20', 'Upcoming']) {
    expect(row('Morning Batch').getByText(text)).toBeInTheDocument()
  }
  for (const text of ['Not assigned', '20 of 20', 'Full', 'Ongoing']) expect(row('Full One').getByText(text)).toBeInTheDocument()
  expect(row('Off').getByText('Inactive')).toBeInTheDocument()
})

it('creates a batch with times as HH:mm and seats as a number', async () => {
  await start({ 'POST /api/batches': ok(morning) })
  await fillNew()
  expect(field('Start date')).toHaveAttribute('min', localIsoDate(new Date()))
  put('Trainer', '7')
  await press('Add batch')
  await screen.findByText('Added Evening Batch')
  expect(sentBodies('POST', '/api/batches')).toEqual([{
    name: 'Evening Batch', code: 'EVE-1', courseId: 2, trainerId: 7, startDate: '2099-01-05', endDate: '2099-04-30',
    startTime: '18:00', endTime: '20:00', capacity: 25,
  }])
})

it('refuses a past start, an end before the start and an end time before the start time', async () => {
  await start()
  await fillNew()
  put('Start date', '2020-01-01')
  put('End date', '2019-12-31')
  put('End time', '18:00')
  put('Seats', '0')
  await press('Add batch')
  expect(field('Start date')).toHaveAccessibleDescription('Start date cannot be in the past')
  expect(field('End date')).toHaveAccessibleDescription('End date cannot be before start date')
  expect(field('End time')).toHaveAccessibleDescription('End time must be after start time')
  expect(field('Seats')).toHaveAccessibleDescription('Enter a whole number from 1')
  expect(sentBodies('POST', '/api/batches')).toEqual([])
})

it('edit locks the code, and the course once students are enrolled', async () => {
  await start({ '/api/batches': ok(pageOf([morning, makeBatch({ id: 2, name: 'Empty One', enrolledCount: 0 })])) })
  await click('Edit Morning Batch')
  expect(field('Code')).toBeDisabled()
  expect(field('Course')).toBeDisabled()
  await press('Cancel')
  await click('Edit Empty One')
  expect(field('Course')).toBeEnabled()
})

it('edit sends only what changed, and choosing Not assigned clears the trainer', async () => {
  await start({ 'PUT /api/batches/1': ok(morning), '/api/batches': ok(pageOf([makeBatch({ startDate: '2020-01-01' })])) })
  await click('Edit Morning Batch')
  await optionsLoaded()
  put('Trainer', '')
  put('Status', 'ONGOING')
  await press('Save changes')
  await screen.findByText('Saved changes to Morning Batch')
  expect(sentBodies('PUT', '/api/batches/1')).toEqual([{ clearTrainer: true, status: 'ONGOING' }])
})

it('keeps a trainer who is no longer active as the current choice', async () => {
  await start({ '/api/trainers': ok(pageOf([makeUser({ id: 99, fullName: 'Someone Else' })])) })
  await click('Edit Morning Batch')
  await dialog().findByRole('option', { name: 'Someone Else' })
  expect(field('Trainer')).toHaveDisplayValue('Asha Reddy')
})

it('shows the seats conflict and keeps what was typed', async () => {
  await start({ 'PUT /api/batches/1': refuse(409, 'Capacity cannot be lower than the 12 students already enrolled') })
  await click('Edit Morning Batch')
  put('Seats', '5')
  await press('Save changes')
  expect(await dialog().findByRole('alert')).toHaveTextContent('Capacity cannot be lower than the 12 students')
  expect(field('Seats')).toHaveValue('5')
})

it('seats open the enrollments of that batch for an admin', async () => {
  await start()
  expect(screen.getByRole('link', { name: '12 of 20 seats taken in Morning Batch' })).toHaveAttribute('href', '/admin/enrollments?batchId=1')
})

it('a counselor only looks batches up', async () => {
  await start({}, '/counselor/courses/batches', 'COUNSELOR')
  expect(screen.getByText('12 of 20')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /seats taken/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Add|Edit|Deactivate/ })).not.toBeInTheDocument()
})

it('deactivating says what happens to its students', async () => {
  await start({ 'DELETE /api/batches/1': ok(null) })
  await click('Deactivate Morning Batch')
  expect(dialog().getByText('Nobody can be enrolled in it. Its 12 students stay enrolled.')).toBeInTheDocument()
  await press('Deactivate')
  expect(await screen.findByText('Deactivated Morning Batch')).toBeInTheDocument()
})

it('the tabs lead between both pages and keep the menu entry highlighted', async () => {
  await start()
  const menuEntry = () => within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Courses & batches' })
  expect(menuEntry()).toHaveAttribute('aria-current', 'page')
  const tabs = within(screen.getByRole('navigation', { name: 'Courses and batches' }))
  expect(tabs.getByRole('link', { name: 'Batches' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(tabs.getByRole('link', { name: 'Courses' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Courses' })).toBeInTheDocument()
  expect(menuEntry()).toHaveAttribute('aria-current', 'page')
})

describe('assigning a trainer', () => {
  const free = makeBatch({ trainerId: null, trainerName: null })
  const routes = {
    '/api/performance/trainers': ok([makeTrainerPerformance(), makeTrainerPerformance({ trainerId: 8, name: 'Dev Rao', activeBatches: 1 })]),
    'PUT /api/batches/1/trainer': ok(morning),
  }
  const loaded = () => dialog().findByRole('option', { name: 'Dev Rao · 1 active batch' })
  const choices = () => [...field('Trainer').querySelectorAll('option')].map(o => o.textContent)

  it('a trainer quality manager gives a batch to a trainer, and can do nothing else to it', async () => {
    await start({ '/api/batches': ok(pageOf([free, makeBatch({ id: 2, name: 'Done', status: 'COMPLETED' })])), ...routes }, '/tqm/courses/batches', 'TRAINER_QUALITY_MANAGER')
    for (const name of [/^edit/i, /^deactivate/i, /^add/i]) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Assign trainer to Done' })).not.toBeInTheDocument()
    await click('Assign trainer to Morning Batch')
    await loaded()
    expect(choices()).toEqual(['Choose a trainer', 'Asha Reddy · 2 active batches', 'Dev Rao · 1 active batch'])
    put('Trainer', '8')
    await press('Assign')
    expect(await screen.findByText('Assigned Morning Batch to Dev Rao')).toBeInTheDocument()
    expect(sentBodies('PUT', '/api/batches/1/trainer')).toEqual([{ trainerId: 8 }])
  })

  it('takes a batch from its trainer, who is not offered again', async () => {
    await start(routes)
    await click('Assign trainer to Morning Batch')
    await loaded()
    expect(choices()).toEqual(['Choose a trainer', 'Dev Rao · 1 active batch', 'Nobody'])
    put('Trainer', 'none')
    await press('Assign')
    expect(await screen.findByText('Morning Batch has no trainer now')).toBeInTheDocument()
    expect(sentBodies('PUT', '/api/batches/1/trainer')).toEqual([{ trainerId: null }])
  })

  it('shows which class clashes', async () => {
    const clash = 'Dev Rao already teaches Evening Batch on Monday from 10:00 to 13:00'
    await start({ ...routes, 'PUT /api/batches/1/trainer': refuse(409, clash) })
    await click('Assign trainer to Morning Batch')
    await loaded()
    put('Trainer', '8')
    await press('Assign')
    expect(await dialog().findByText(clash)).toBeInTheDocument()
  })

  it('lists batches that still need a trainer, or those of one trainer', async () => {
    const calls = await start({ ...routes, '/api/trainers': ok(pageOf([makeUser()])) }, '/tqm/courses/batches?trainerId=none', 'TRAINER_QUALITY_MANAGER')
    expect(calls).toContain('/api/batches?unassigned=true&page=0&size=20')
    await screen.findByRole('option', { name: 'Asha Reddy' })
    fireEvent.change(screen.getByLabelText('Trainer'), { target: { value: '7' } })
    await waitFor(() => expect(calls).toContain('/api/batches?trainerId=7&page=0&size=20'))
  })

  it('a counselor only looks', async () => {
    await start(routes, '/counselor/courses/batches', 'COUNSELOR')
    expect(screen.queryByRole('button', { name: /assign trainer/i })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Trainer')).not.toBeInTheDocument()
  })
})
