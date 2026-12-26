import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Lead, Role } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeCounselorPerformance, makeCourse, makeLead, makeUser, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 26, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = async (leads: Lead[], routes: Record<string, Route> = {}, path = '/admin/leads', role: Role = 'ADMIN') => {
  const calls = stubApi({
    '/api/leads': ok(pageOf(leads)),
    '/api/courses': ok(pageOf([makeCourse(), makeCourse({ id: 2, name: 'Data Analytics' })])),
    '/api/counselors': ok(pageOf([makeUser({ id: 21, fullName: 'Anita Counselor', role: 'COUNSELOR' })])),
    ...routes,
  })
  renderAt(path, signedIn(role))
  await screen.findByText('Kiran Das')
  return calls
}
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const cellsOf = (name: string) => within(screen.getByText(name).closest('tr')!)
const choices = (label: string) => [...field(label).querySelectorAll('option')].map(o => o.textContent)

it('lists leads and sends every filter', async () => {
  const calls = await start([makeLead()], {}, '/admin/leads?search=k&status=NEW&source=WALK_IN&courseId=1&counselorId=21&page=2')
  expect(calls).toContain('/api/leads?search=k&status=NEW&source=WALK_IN&courseId=1&counselorId=21&page=1&size=20')
  for (const text of ['9000011111', 'Full Stack Java', 'Walk-in', 'Anita Counselor', '5 Jan 2027', 'New']) {
    expect(cellsOf('Kiran Das').getByText(text)).toBeInTheDocument()
  }
})

it('a counselor sees no counselor column, filter or field, and only leads they own', async () => {
  const calls = await start([makeLead()], { 'POST /api/leads': ok(makeLead()) }, '/counselor/leads?counselorId=99', 'COUNSELOR')
  expect(calls).toContain('/api/leads?page=0&size=20')
  expect(calls.some(c => c.startsWith('/api/counselors'))).toBe(false)
  expect(screen.queryByRole('columnheader', { name: 'Counselor' })).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Counselor' })).not.toBeInTheDocument()
  await click('Add lead')
  expect(dialog().queryByLabelText('Counselor')).not.toBeInTheDocument()
})

it('follow-ups due is its own view, without filters', async () => {
  const calls = await start([makeLead({ followUpDate: '2026-12-20' })], {}, '/admin/leads?view=due')
  expect(calls).toContain('/api/leads/follow-ups?size=20&page=0')
  expect(calls.some(c => c.startsWith('/api/leads?'))).toBe(false)
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Follow-ups due' })).toHaveAttribute('aria-current', 'page')
  await userEvent.click(screen.getByRole('link', { name: 'All leads' }))
  expect(await screen.findByRole('searchbox')).toBeInTheDocument()
})

it('marks an open lead overdue or due today, and a closed one neither', async () => {
  await start([
    makeLead({ followUpDate: '2026-12-25' }),
    makeLead({ id: 2, firstName: 'Due', followUpDate: '2026-12-26' }),
    makeLead({ id: 3, firstName: 'Lost', followUpDate: '2026-12-01', status: 'LOST' }),
    makeLead({ id: 4, firstName: 'Later', followUpDate: null }),
  ])
  expect(cellsOf('Kiran Das').getByText('Overdue')).toBeInTheDocument()
  expect(cellsOf('Due Das').getByText('Today')).toBeInTheDocument()
  expect(cellsOf('Lost Das').queryByText('Overdue')).not.toBeInTheDocument()
  expect(cellsOf('Later Das').getByText('—')).toBeInTheDocument()
})

it('creates a lead, leaving out empty optional fields', async () => {
  await start([makeLead()], { 'POST /api/leads': ok(makeLead()) })
  await click('Add lead')
  put('First name', 'Meena')
  put('Phone', '9000022222')
  put('Source', 'REFERRAL')
  await press('Add lead')
  await screen.findByText('Added Meena')
  expect(sentBodies('POST', '/api/leads')).toEqual([{ firstName: 'Meena', phone: '9000022222', source: 'REFERRAL' }])
})

it('checks name, phone, email, source and follow-up date before sending', async () => {
  await start([makeLead()])
  await click('Add lead')
  put('Phone', '123456789012345')
  put('Email', 'nope')
  put('Follow-up date', '2026-12-25')
  await press('Add lead')
  expect(field('First name')).toHaveAccessibleDescription('First name is required')
  expect(field('Phone')).toHaveAccessibleDescription('Phone must be 7-14 digits, optionally starting with +')
  expect(field('Email')).toHaveAccessibleDescription('Invalid email address')
  expect(field('Source')).toHaveAccessibleDescription('Lead source is required')
  expect(field('Follow-up date')).toHaveAccessibleDescription('Follow-up date cannot be in the past')
  expect(sentBodies('POST', '/api/leads')).toEqual([])
})

it('changing only the notes of a lead with a past follow-up date sends only the notes', async () => {
  await start([makeLead({ followUpDate: '2026-12-01' })], { 'PUT /api/leads/1': ok(makeLead()) })
  await click('Edit Kiran Das')
  put('Notes', 'Call after 6 pm')
  await press('Save changes')
  await screen.findByText('Saved changes to Kiran Das')
  expect(sentBodies('PUT', '/api/leads/1')).toEqual([{ notes: 'Call after 6 pm' }])
})

it('assigns a counselor and moves the follow-up date', async () => {
  await start([makeLead({ counselorId: null, counselorName: null })], { 'PUT /api/leads/1': ok(makeLead()) })
  await click('Edit Kiran Das')
  await dialog().findByRole('option', { name: 'Anita Counselor' })
  put('Counselor', '21')
  put('Follow-up date', '2027-01-10')
  await press('Save changes')
  await screen.findByText('Saved changes to Kiran Das')
  expect(sentBodies('PUT', '/api/leads/1')).toEqual([{ counselorId: 21, followUpDate: '2027-01-10' }])
})

it('a follow-up date, course and counselor cannot be emptied once set', async () => {
  await start([makeLead()])
  await click('Edit Kiran Das')
  expect(choices('Course')).not.toContain('Not decided')
  expect(choices('Counselor')).not.toContain('Not assigned')
  put('Follow-up date', '')
  await press('Save changes')
  expect(field('Follow-up date')).toHaveAccessibleDescription("A follow-up date can be moved, but not removed")
})

it('marking a lead lost needs a reason and sends it', async () => {
  await start([makeLead()], { 'PUT /api/leads/1': ok(makeLead()) })
  await click('Edit Kiran Das')
  expect(choices('Status')).toEqual(['New', 'Contacted', 'Interested', 'Follow-up', 'Lost'])
  expect(dialog().queryByLabelText('Why was it lost?')).not.toBeInTheDocument()
  put('Status', 'LOST')
  await press('Save changes')
  expect(field('Why was it lost?')).toHaveAccessibleDescription('Say why, for the reports')
  put('Why was it lost?', 'Chose another institute')
  await press('Save changes')
  await screen.findByText('Saved changes to Kiran Das')
  expect(sentBodies('PUT', '/api/leads/1')).toEqual([{ status: 'LOST', lostReason: 'Chose another institute' }])
})

it('a lost lead can be reopened', async () => {
  await start([makeLead({ status: 'LOST', lostReason: 'Too far' })], { 'PUT /api/leads/1': ok(makeLead()) })
  await click('Edit Kiran Das')
  expect(field('Why was it lost?')).toHaveValue('Too far')
  put('Status', 'CONTACTED')
  await press('Save changes')
  await screen.findByText('Saved changes to Kiran Das')
  expect(sentBodies('PUT', '/api/leads/1')).toEqual([{ status: 'CONTACTED' }])
})

it('a converted lead offers only its notes', async () => {
  await start([makeLead({ status: 'CONVERTED' })], { 'PUT /api/leads/1': ok(makeLead()) })
  await click('Edit Kiran Das')
  expect(dialog().getAllByRole('textbox')).toHaveLength(1)
  expect(dialog().queryByRole('combobox')).not.toBeInTheDocument()
  put('Notes', 'Prefers mornings')
  await press('Save changes')
  await screen.findByText('Saved changes to Kiran Das')
  expect(sentBodies('PUT', '/api/leads/1')).toEqual([{ notes: 'Prefers mornings' }])
})

it("removing warns that it can't be undone, and keeps the dialog open if refused", async () => {
  let refused = true
  await start([makeLead()], { 'DELETE /api/leads/1': () => (refused ? refuse(404, 'Lead not found with id: 1') : ok(null)) })
  await click('Remove Kiran Das')
  expect(dialog().getByText(/can't be undone, and its phone number and email can't be used for a new lead/)).toBeInTheDocument()
  await press('Remove lead')
  expect(await dialog().findByRole('alert')).toHaveTextContent('Lead not found with id: 1')
  refused = false
  await press('Remove lead')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByText('Removed Kiran Das')).toBeInTheDocument()
})

describe('assigning', () => {
  const free = makeLead({ counselorId: null, counselorName: null })
  const second = makeLead({ id: 2, firstName: 'Meena' })
  const won = makeLead({ id: 3, firstName: 'Won', status: 'CONVERTED' })
  const team = [makeCounselorPerformance(), makeCounselorPerformance({ counselorId: 22, name: 'Bala Iyer', openLeads: 1 }), makeCounselorPerformance({ counselorId: 23, name: 'Gone Away', active: false })]
  const routes = { '/api/performance/counselors': ok(team), 'PUT /api/leads/assignment': ok(2) }
  const tick = (name: string) => userEvent.click(screen.getByRole('checkbox', { name }))
  const choose = async (value: string) => {
    await dialog().findByRole('option', { name: 'Bala Iyer · 1 open lead' })
    put('Counselor', value)
  }

  it('gives the ticked leads to a counselor, showing how many each one has', async () => {
    await start([free, second, won], routes, '/team-leader/leads', 'TEAM_LEADER')
    expect(screen.getByRole('checkbox', { name: 'Select Won Das' })).toBeDisabled()
    await tick('Select all open leads on this page')
    expect(screen.getByText('2 leads selected')).toBeInTheDocument()
    await click('Assign')
    await choose('22')
    expect(choices('Counselor')).toEqual(['Choose a counselor', 'Anita Counselor · 4 open leads', 'Bala Iyer · 1 open lead', 'Nobody'])
    await press('Assign')
    expect(await screen.findByText('Assigned 2 leads to Bala Iyer')).toBeInTheDocument()
    expect(sentBodies('PUT', '/api/leads/assignment')).toEqual([{ leadIds: [1, 2], counselorId: 22 }])
    expect(screen.queryByText('2 leads selected')).not.toBeInTheDocument()
  })

  it('takes leads back, and only offers that when one has a counselor', async () => {
    await start([free, second], { ...routes, 'PUT /api/leads/assignment': ok(1) })
    await tick('Select Kiran Das')
    await click('Assign')
    await choose('')
    expect(choices('Counselor')).not.toContain('Nobody')
    await press('Cancel')
    await tick('Select Kiran Das')
    await tick('Select Meena Das')
    await click('Assign')
    await choose('none')
    await press('Assign')
    expect(await screen.findByText('Took 1 lead back')).toBeInTheDocument()
    expect(sentBodies('PUT', '/api/leads/assignment')).toEqual([{ leadIds: [2], counselorId: null }])
  })

  it('needs a counselor, shows why the backend refuses, and keeps the ticks', async () => {
    await start([free, second], { ...routes, 'PUT /api/leads/assignment': refuse(409, 'Meena Das is already converted. No leads were assigned.') })
    await tick('Select Kiran Das')
    await click('Assign')
    await dialog().findByRole('option', { name: 'Bala Iyer · 1 open lead' })
    await press('Assign')
    expect(field('Counselor')).toHaveAccessibleDescription('Choose a counselor')
    put('Counselor', '22')
    await press('Assign')
    expect(await dialog().findByText('Meena Das is already converted. No leads were assigned.')).toBeInTheDocument()
    await press('Cancel')
    expect(screen.getByRole('checkbox', { name: 'Select Kiran Das' })).toBeChecked()
  })

  it('forgets the ticks when the list changes', async () => {
    await start([free, second], routes)
    await tick('Select Kiran Das')
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'NEW' } })
    expect(await screen.findByRole('checkbox', { name: 'Select Kiran Das' })).not.toBeChecked()
    expect(screen.queryByText('1 lead selected')).not.toBeInTheDocument()
  })

  it('lists leads nobody has yet', async () => {
    const calls = await start([free], routes, '/team-leader/leads?counselorId=none', 'TEAM_LEADER')
    expect(calls).toContain('/api/leads?unassigned=true&page=0&size=20')
    expect(screen.getByLabelText('Counselor')).toHaveValue('none')
  })

  it('a team leader edits but does not convert or remove, and a counselor cannot assign', async () => {
    await start([free], routes, '/team-leader/leads', 'TEAM_LEADER')
    expect(screen.getByRole('button', { name: 'Edit Kiran Das' })).toBeInTheDocument()
    for (const name of [/^convert/i, /^remove/i]) expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
  })

  it('a counselor has nothing to tick', async () => {
    await start([free], routes, '/counselor/leads', 'COUNSELOR')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
