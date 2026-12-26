import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { fail, ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeClass, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0)) // a Wednesday
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const monday = makeClass()

const start = async (routes: Record<string, Route> = {}, role: Role = 'ADMIN', query = '') => {
  stubApi({
    '/api/timetable': ok([monday]),
    '/api/batches?status=UPCOMING': ok(pageOf([makeBatch({ id: 2, name: 'Evening Batch' })])),
    '/api/batches?status=ONGOING': ok(pageOf([makeBatch({ status: 'ONGOING' })])),
    ...routes,
  })
  renderAt(`/${role.toLowerCase()}/timetable${query}`, signedIn(role))
  await screen.findByRole('heading', { level: 1, name: 'Timetable' })
}
const day = (name: string) => within(screen.getByRole('region', { name }))
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const optionsLoaded = () => dialog().findByRole('option', { name: 'Evening Batch' })

const fillNew = async () => {
  await click('Add class')
  await optionsLoaded()
  put('Batch', '2')
  put('Day', 'FRIDAY')
  put('Start time', '18:00')
  put('End time', '20:00')
}

it('groups classes by day from Monday, earliest first, and marks today', async () => {
  await start({
    '/api/timetable': ok([
      makeClass({ id: 3, dayOfWeek: 'WEDNESDAY', batchName: 'Wed Batch' }),
      makeClass({ id: 2, startTime: '14:00:00', endTime: '15:00:00', batchName: 'Later Batch' }),
      monday,
      makeClass({ id: 4, dayOfWeek: 'SUNDAY', batchName: 'Sunday Batch' }),
    ]),
  })
  await screen.findByText('Wed Batch')
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['Monday', 'Wednesday', 'Sunday'])
  const rows = day('Monday').getAllByRole('row').slice(1)
  expect(within(rows[0]).getByText('Morning Batch')).toBeInTheDocument()
  expect(within(rows[1]).getByText('Later Batch')).toBeInTheDocument()
  for (const text of ['10:00 to 12:00', 'Full Stack Java', 'Streams', 'Lab 2', 'Asha Reddy']) expect(within(rows[0]).getByText(text)).toBeInTheDocument()
  expect(day('Wednesday').getByText('Today')).toBeInTheDocument()
  expect(day('Monday').queryByText('Today')).not.toBeInTheDocument()
})

it('says when the batch of a class has not started', async () => {
  await start({ '/api/timetable': ok([makeClass({ batchStatus: 'UPCOMING', batchStartDate: '2027-01-05' })]) })
  expect(await screen.findByText('Full Stack Java · starts 5 Jan 2027')).toBeInTheDocument()
})

it.each(['TRAINER', 'STUDENT'] as const)('a %s sees their classes without actions', async role => {
  await start({ '/api/timetable': ok([makeClass({ notes: 'Bring a laptop' })]) }, role)
  expect(await screen.findByText('Morning Batch')).toBeInTheDocument()
  expect(screen.getByText('Bring a laptop')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Add|Edit|Remove/ })).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Show')).not.toBeInTheDocument()
})

it("adds a class with the admin's organization and times as HH:mm", async () => {
  await start({ 'POST /api/timetable': ok(monday) })
  await fillNew()
  put('Room', ' Lab 1 ')
  await press('Add class')
  expect(await screen.findByText('Added a class for Evening Batch')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/timetable')).toEqual([
    { organizationId: 1, batchId: 2, dayOfWeek: 'FRIDAY', startTime: '18:00', endTime: '20:00', room: 'Lab 1' },
  ])
})

it('refuses an end before the start', async () => {
  await start()
  await fillNew()
  put('End time', '17:00')
  await press('Add class')
  expect(field('End time')).toHaveAccessibleDescription('End time must be after start time')
  expect(sentBodies('POST', '/api/timetable')).toEqual([])
})

it('shows a clash on the form and keeps what was typed', async () => {
  await start({ 'POST /api/timetable': refuse(400, 'Room Lab 1 is already occupied at this time') })
  await fillNew()
  put('Room', 'Lab 1')
  await press('Add class')
  expect(await dialog().findByRole('alert')).toHaveTextContent('Room Lab 1 is already occupied at this time')
  expect(field('Room')).toHaveValue('Lab 1')
})

it('emptying the room clears it, and the rest is sent along', async () => {
  await start({ 'PUT /api/timetable/1': ok(monday) })
  await click('Edit Morning Batch, Monday 10:00')
  expect(field('Batch')).toHaveDisplayValue('Morning Batch')
  put('Room', '')
  await press('Save changes')
  expect(await screen.findByText('Saved changes to the class')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/timetable/1')).toEqual([
    { batchId: 1, dayOfWeek: 'MONDAY', startTime: '10:00', endTime: '12:00', topic: 'Streams' },
  ])
})

it('removes a class', async () => {
  await start({ 'DELETE /api/timetable/1': ok(null) })
  await click('Remove Morning Batch, Monday 10:00')
  expect(dialog().getByText(/Students and the trainer no longer see it. You can restore it under Removed./)).toBeInTheDocument()
  await press('Remove')
  expect(await screen.findByText('Removed the class')).toBeInTheDocument()
  expect(sentBodies('DELETE', '/api/timetable/1')).toHaveLength(1)
})

it('restores a class from Removed, or says why it cannot', async () => {
  let clash = true
  await start({
    '/api/timetable': ok([makeClass({ active: false, notes: 'Old' }), makeClass({ id: 2, batchName: 'Current Batch' })]),
    'PUT /api/timetable/1': () => (clash ? refuse(400, 'Trainer already has another class at this time') : ok(monday)),
  })
  expect(await screen.findByText('Current Batch', { selector: 'div' })).toBeInTheDocument()
  expect(screen.queryByText('Morning Batch', { selector: 'div' })).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'REMOVED' } })
  await click('Restore Morning Batch, Monday 10:00')
  expect(screen.queryByText('Current Batch', { selector: 'div' })).not.toBeInTheDocument()
  await press('Restore')
  expect(await dialog().findByRole('alert')).toHaveTextContent('Trainer already has another class at this time')
  clash = false
  await press('Restore')
  expect(await screen.findByText('Restored the class')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/timetable/1')[1]).toEqual({
    batchId: 1, dayOfWeek: 'MONDAY', startTime: '10:00', endTime: '12:00', room: 'Lab 2', topic: 'Streams', notes: 'Old', active: true,
  })
})

it('leaves out classes of completed and cancelled batches', async () => {
  await start({ '/api/timetable': ok([monday, makeClass({ id: 2, batchName: 'Done', batchStatus: 'COMPLETED' }), makeClass({ id: 3, batchName: 'Off', batchStatus: 'CANCELLED' })]) })
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2))
  expect(screen.queryByText('Done')).not.toBeInTheDocument()
})

it('filters by batch and clears the filter', async () => {
  await start({ '/api/timetable': ok([monday, makeClass({ id: 2, batchId: 5, batchName: 'Other' })]) }, 'ADMIN', '?batchId=5')
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2))
  fireEvent.change(screen.getByLabelText('Show'), { target: { value: 'REMOVED' } })
  expect(await screen.findByText('No classes match these filters')).toBeInTheDocument()
  await click('Clear filters')
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(3))
})

it('offers another try when loading fails, and says when there is nothing', async () => {
  let reply = fail()
  await start({ '/api/timetable': () => reply }, 'STUDENT')
  expect(await screen.findByText("Couldn't load this.")).toBeInTheDocument()
  reply = ok([])
  await click('Try again')
  expect(await screen.findByText('No classes yet')).toBeInTheDocument()
})

it('a trainer quality manager sees every class and can pick a batch, but changes nothing', async () => {
  stubApi({ '/api/timetable': ok([makeClass(), makeClass({ id: 2, batchId: 2, batchName: 'Evening Batch' })]) })
  renderAt('/tqm/timetable', signedIn('TRAINER_QUALITY_MANAGER'))
  await screen.findByText('Evening Batch', { selector: 'td *' })
  for (const name of [/add class/i, /^edit/i, /^remove/i]) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Show')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Batch'), { target: { value: '2' } })
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(2)) // its header and one class
  expect(screen.getByText('Evening Batch', { selector: 'td *' })).toBeInTheDocument()
})
