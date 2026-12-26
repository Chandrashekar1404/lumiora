import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Notification, Role } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeOrganization } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const note = (id: number, extra: Partial<Notification> = {}): Notification => ({
  id, title: `Note ${id}`, message: `Text ${id}`, type: 'GENERAL', read: true, createdAt: '2026-12-26T14:05:09', ...extra,
})
const homes: Partial<Record<Role, string>> = { SUPER_ADMIN: '/super-admin', ADMIN: '/admin', STUDENT: '/student' }
const start = async (role: Role = 'STUDENT', routes: Record<string, Route> = {}, query = '') => {
  const calls = stubApi({
    '/api/notifications': ok([note(3, { read: false }), note(2, { read: false }), note(1)]),
    '/api/dashboard/me': ok({ unreadNotifications: 2 }),
    '/api/organizations': ok([makeOrganization({ id: 3, name: 'North Campus' }), makeOrganization({ id: 4, name: 'Closed One', active: false })]),
    ...routes,
  })
  renderAt(`${homes[role]}/notifications${query}`, signedIn(role))
  await screen.findByText('Note 3')
  return calls
}
const items = () => within(screen.getByRole('list', { name: 'Notifications' })).getAllByRole('listitem')
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const dialog = () => within(screen.getByRole('dialog'))
const put = (label: string, value: string) => fireEvent.change(dialog().getByLabelText(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const BROADCAST = '/api/notifications/broadcast'

it('lists notifications newest first and marks the unread ones', async () => {
  await start()
  expect(items().map(i => within(i).getByText(/^Note/).textContent)).toEqual(['Note 3', 'Note 2', 'Note 1'])
  expect(within(items()[0]).getByText('Unread')).toBeInTheDocument()
  expect(within(items()[0]).getByText('Text 3')).toBeInTheDocument()
  expect(within(items()[2]).queryByText('Unread')).not.toBeInTheDocument()
  expect(within(items()[2]).queryByRole('button')).not.toBeInTheDocument()
})

it('marking one or all as read updates the bell', async () => {
  let unread = 2
  const all = () => ok([note(3, { read: unread < 2 }), note(2, { read: unread < 1 }), note(1)])
  await start('STUDENT', {
    '/api/notifications': all,
    '/api/dashboard/me': () => ok({ unreadNotifications: unread }),
    'PUT /api/notifications/3/read': () => { unread = 1; return ok(null) },
    'PUT /api/notifications/read-all': () => { unread = 0; return ok(1) },
  })
  await screen.findByRole('link', { name: 'Notifications, 2 unread' })
  await click('Mark Note 3 as read')
  expect(await screen.findByRole('link', { name: 'Notifications, 1 unread' })).toBeInTheDocument()
  await click('Mark all as read')
  expect(await screen.findByRole('link', { name: 'Notifications' })).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument())
})

it('filters unread and shows more', async () => {
  await start('STUDENT', { '/api/notifications': ok(Array.from({ length: 35 }, (_, i) => note(35 - i, { read: i !== 2, title: i === 0 ? 'Note 3' : `Note x${i}` }))) })
  expect(items()).toHaveLength(30)
  await click('Show more')
  expect(items()).toHaveLength(35)
  expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: 'Unread' }))
  expect(items()).toHaveLength(1)
  expect(screen.getByTestId('where')).toHaveAttribute('data-search', '?view=unread')
})

it('an admin sends an announcement to one role after confirming', async () => {
  await start('ADMIN', { [`POST ${BROADCAST}`]: ok({ sentCount: 12 }) })
  await click('Send announcement')
  await press('Continue')
  expect(dialog().getByLabelText('Title')).toHaveAccessibleDescription('Title is required')
  expect(dialog().getByLabelText('Message')).toHaveAccessibleDescription('Message is required')
  put('Send to', 'STUDENT')
  put('Title', 'Holiday')
  put('Message', 'Closed on Friday')
  await press('Continue')
  expect(dialog().getByText("Send to all students of Demo Institute? It can't be taken back.")).toBeInTheDocument()
  expect(sentBodies('POST', BROADCAST)).toEqual([])
  await press('Send')
  expect(await screen.findByText('Sent to 12 people')).toBeInTheDocument()
  expect(sentBodies('POST', BROADCAST)).toEqual([{ organizationId: 1, targetRole: 'STUDENT', title: 'Holiday', message: 'Closed on Friday', type: 'ANNOUNCEMENT' }])
})

it('going back from the confirm step keeps the text', async () => {
  await start('ADMIN')
  await click('Send announcement')
  put('Title', 'Holiday')
  put('Message', 'Closed on Friday')
  await press('Continue')
  expect(dialog().getByText("Send to everyone at Demo Institute? It can't be taken back.")).toBeInTheDocument()
  await press('Back')
  expect(dialog().getByLabelText('Title')).toHaveValue('Holiday')
  expect(dialog().getByLabelText('Message')).toHaveValue('Closed on Friday')
})

it('a super admin has to choose an organization', async () => {
  await start('SUPER_ADMIN', { [`POST ${BROADCAST}`]: ok({ sentCount: 1 }) })
  await click('Send announcement')
  await dialog().findByRole('option', { name: 'North Campus' })
  expect(dialog().queryByRole('option', { name: 'Closed One' })).not.toBeInTheDocument()
  put('Title', 'Hello')
  put('Message', 'All')
  await press('Continue')
  expect(dialog().getByLabelText('Organization')).toHaveAccessibleDescription('Organization is required')
  put('Organization', '3')
  await press('Continue')
  expect(dialog().getByText(/everyone at North Campus/)).toBeInTheDocument()
  await press('Send')
  expect(await screen.findByText('Sent to 1 person')).toBeInTheDocument()
  expect(sentBodies('POST', BROADCAST)).toEqual([{ organizationId: 3, title: 'Hello', message: 'All', type: 'ANNOUNCEMENT' }])
})

it('others cannot send', async () => {
  await start()
  expect(screen.queryByRole('button', { name: 'Send announcement' })).not.toBeInTheDocument()
})

it('shows why an announcement was refused', async () => {
  await start('ADMIN', { [`POST ${BROADCAST}`]: refuse(400, 'No active users found') })
  await click('Send announcement')
  put('Title', 'Holiday')
  put('Message', 'Closed')
  await press('Continue')
  await press('Send')
  expect(await dialog().findByRole('alert')).toHaveTextContent('No active users found')
})

it('says so when there is nothing', async () => {
  stubApi({ '/api/notifications': ok([]) })
  renderAt('/student/notifications', signedIn('STUDENT'))
  expect(await screen.findByText('No notifications yet')).toBeInTheDocument()
})
