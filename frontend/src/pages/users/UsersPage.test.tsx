import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fail, ok, stubApi, type Reply, type Route } from '../../test/api'
import { makeOrganization, makeUser, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const open = (path: string, routes: Record<string, Route>, role: 'ADMIN' | 'SUPER_ADMIN' = 'ADMIN') => {
  const calls = stubApi({ '/api/organizations': ok([makeOrganization(), makeOrganization({ id: 2, name: 'City Academy' })]), ...routes })
  renderAt(path, signedIn(role))
  return { users: () => calls.filter(c => c.startsWith('/api/users')), all: calls }
}
const row = async (name: string) => (await screen.findByText(name)).closest('tr')!
const query = (call: string) => new URLSearchParams(call.split('?')[1])

it('shows each user with role, status and last sign-in', async () => {
  open('/admin/users', {
    '/api/users': ok(pageOf([
      makeUser(),
      makeUser({ id: 8, fullName: 'Imran Khan', role: 'ACCOUNTANT', locked: true, lastLoginAt: null }),
      makeUser({ id: 9, fullName: 'Meena Rao', status: 'INACTIVE', locked: true }),
    ])),
  })
  const asha = within(await row('Asha Reddy'))
  for (const text of ['asha@demo.in', 'Trainer', '9876543210', 'Active', '20 Dec 2026']) expect(asha.getByText(text)).toBeInTheDocument()
  const imran = within(await row('Imran Khan'))
  expect(imran.getByText('Locked')).toBeInTheDocument()
  expect(imran.getByText('Never')).toBeInTheDocument()
  expect(within(await row('Meena Rao')).getByText('Inactive')).toBeInTheDocument()
  expect(screen.getByText('3 users')).toBeInTheDocument()
})

it('sends the filters and page from the URL', async () => {
  const { users } = open('/admin/users?role=TRAINER&status=ACTIVE&page=2', {
    '/api/users': ok(pageOf([makeUser()], { page: 1, totalElements: 21, totalPages: 2 })),
  })
  await row('Asha Reddy')
  expect(Object.fromEntries(query(users()[0]))).toEqual({ role: 'TRAINER', status: 'ACTIVE', page: '1', size: '20' })
  expect(screen.getByRole('combobox', { name: 'Role' })).toHaveValue('TRAINER')
  expect(screen.getByText('21-21 of 21')).toBeInTheDocument()
})

it('ignores filter values it does not know, instead of failing the list', async () => {
  const { users } = open('/admin/users?role=BOSS&status=ASLEEP&organizationId=9', { '/api/users': ok(pageOf([makeUser()])) })
  await row('Asha Reddy')
  expect(Object.fromEntries(query(users()[0]))).toEqual({ page: '0', size: '20' })
})

it('an admin sees no organization column, filter or Super admin role', async () => {
  const { all } = open('/admin/users', { '/api/users': ok(pageOf([makeUser()])) })
  await row('Asha Reddy')
  expect(screen.getByRole('columnheader', { name: 'Role' })).toBeInTheDocument()
  expect(screen.queryByText('Demo Institute', { selector: 'td *' })).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Organization' })).not.toBeInTheDocument()
  expect(screen.queryByRole('option', { name: 'Super admin' })).not.toBeInTheDocument()
  expect(all.some(c => c.startsWith('/api/organizations'))).toBe(false)
})

it('a super admin can filter by organization', async () => {
  const { users } = open('/super-admin/users', {
    '/api/users': ok(pageOf([makeUser(), makeUser({ id: 2, fullName: 'Root', role: 'SUPER_ADMIN', organizationId: null, organizationName: null })])),
  }, 'SUPER_ADMIN')
  expect(within(await row('Asha Reddy')).getByText('Demo Institute')).toBeInTheDocument()
  expect(within(await row('Root')).getByText('—')).toBeInTheDocument()
  await screen.findByRole('option', { name: 'City Academy' })
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Organization' }), 'City Academy')
  await waitFor(() => expect(query(users().at(-1)!).get('organizationId')).toBe('2'))
})

it('typing in search sends one request after a pause and returns to the first page', async () => {
  const { users } = open('/admin/users?role=TRAINER&page=2', {
    '/api/users': ok(pageOf([makeUser()], { page: 1, totalElements: 21, totalPages: 2 })),
  })
  await row('Asha Reddy')
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search users' }), 'asha')
  await waitFor(() => expect(users()).toHaveLength(2))
  expect(Object.fromEntries(query(users()[1]))).toEqual({ role: 'TRAINER', search: 'asha', page: '0', size: '20' })
})

it('shows the newer search when the older reply arrives last', async () => {
  let answerOld: (reply: Reply) => void = () => {}
  open('/admin/users?search=old', {
    '/api/users': () => new Promise<Reply>(resolve => { answerOld = resolve }),
    '/api/users?search=new': ok(pageOf([makeUser({ fullName: 'New Match' })])),
  })
  const box = await screen.findByRole('searchbox', { name: 'Search users' })
  await userEvent.clear(box)
  await userEvent.type(box, 'new')
  await row('New Match')
  answerOld(ok(pageOf([makeUser({ fullName: 'Old Match' })])))
  await new Promise(resolve => setTimeout(resolve, 50))
  expect(screen.getByText('New Match')).toBeInTheDocument()
  expect(screen.queryByText('Old Match')).not.toBeInTheDocument()
})

it('goes to the last page that exists when the current one is empty', async () => {
  open('/admin/users?status=ACTIVE&page=3', {
    '/api/users': ok(pageOf([], { page: 2, totalElements: 40, totalPages: 2 })),
    '/api/users?status=ACTIVE&page=1': ok(pageOf([makeUser()], { page: 1, totalElements: 40, totalPages: 2 })),
  })
  await row('Asha Reddy')
  expect(screen.getByTestId('where')).toHaveAttribute('data-search', '?status=ACTIVE&page=2')
})

it('offers to clear the filters when nothing matches', async () => {
  open('/admin/users?search=zzz', {
    '/api/users': ok(pageOf([makeUser()])),
    '/api/users?search=zzz': ok(pageOf([])),
  })
  await screen.findByText('No users match these filters')
  await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  await row('Asha Reddy')
  expect(screen.getByRole('searchbox', { name: 'Search users' })).toHaveValue('')
})

it('shows an error with Try again when the list fails', async () => {
  let working = false
  open('/admin/users', { '/api/users': () => (working ? ok(pageOf([makeUser()])) : fail()) })
  const retry = await screen.findByRole('button', { name: 'Try again' })
  working = true
  await userEvent.click(retry)
  await row('Asha Reddy')
})

it('a trainer cannot open the users page', async () => {
  stubApi({})
  renderAt('/admin/users', signedIn('TRAINER'))
  expect(await screen.findByText(/don't have access/i)).toBeInTheDocument()
})
