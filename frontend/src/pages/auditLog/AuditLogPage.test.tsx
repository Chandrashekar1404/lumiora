import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AuditEntry, Role } from '../../api/types'
import { ok, stubApi } from '../../test/api'
import { makeOrganization, makeUser, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const entry = (extra: Partial<AuditEntry> = {}): AuditEntry => ({
  id: 1, actorUserId: 2, actorEmail: 'asha@demo.in', action: 'UPDATE', entityType: 'FeeAccount', entityId: 5, organizationId: 3,
  details: 'Fee changed to 8000.00', createdAt: '2026-12-26T14:05:09', ...extra,
})
const start = async (role: Role = 'ADMIN', query = '') => {
  const calls = stubApi({
    '/api/audit-logs': ok(pageOf([
      entry(),
      entry({ id: 2, actorUserId: null, actorEmail: null, action: 'LOGIN_FAILED', entityType: 'User', entityId: null, details: null }),
      entry({ id: 3, action: 'EXPORT', entityType: 'Starship', entityId: 7, details: null }),
    ])),
    '/api/users/2': ok(makeUser({ id: 2, fullName: 'Asha Rao', email: 'asha@demo.in' })),
    '/api/users?': ok(pageOf([makeUser({ id: 2, fullName: 'Asha Rao', email: 'asha@demo.in' })])),
    '/api/organizations': ok([makeOrganization({ id: 3, name: 'North Campus' })]),
  })
  renderAt(`${role === 'ADMIN' ? '/admin' : '/super-admin'}/audit-log${query}`, signedIn(role))
  await screen.findByText('Fee changed to 8000.00')
  return calls
}
const rows = () => screen.getAllByRole('row').slice(1).map(r => within(r))
const logCalls = (calls: string[]) => calls.filter(c => c.startsWith('/api/audit-logs'))

it('lists entries in plain words, latest first', async () => {
  const calls = await start()
  expect(logCalls(calls)).toEqual(['/api/audit-logs?page=0&size=20'])
  for (const text of ['26 Dec 2026', '14:05', 'asha@demo.in', 'Updated', 'Fee 5', 'Fee changed to 8000.00']) expect(rows()[0].getByText(text)).toBeInTheDocument()
  expect(rows()[1].getByText('Failed sign-in')).toBeInTheDocument()
  expect(screen.queryByText('North Campus')).not.toBeInTheDocument()
})

it('an entry without a person says System', async () => {
  await start()
  expect(rows()[1].getByText('System')).toBeInTheDocument()
})

it('shows an unknown record type as it is', async () => {
  await start()
  expect(rows()[2].getByText('Starship 7')).toBeInTheDocument()
})

it('filters by person, action, record type and days', async () => {
  const calls = await start('ADMIN', '?action=UPDATE&entityType=FeeAccount&from=2026-12-01')
  expect(logCalls(calls)).toEqual(['/api/audit-logs?action=UPDATE&entityType=FeeAccount&from=2026-12-01T00%3A00%3A00&page=0&size=20'])
  await userEvent.type(screen.getByRole('combobox', { name: 'Person' }), 'asha')
  await userEvent.click(await screen.findByRole('option', { name: /Asha Rao/ }))
  await waitFor(() => expect(logCalls(calls).at(-1)).toContain('?actorUserId=2&action=UPDATE'))
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Person' })).toHaveValue('Asha Rao'))
})

it('the last day counts to its end', async () => {
  const calls = await start()
  fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-26' } })
  await waitFor(() => expect(logCalls(calls)).toContain('/api/audit-logs?to=2026-12-26T23%3A59%3A59.999999&page=0&size=20'))
})

it('a super admin sees the organization', async () => {
  await start('SUPER_ADMIN')
  // Under the person, because a column of its own leaves no room for the details.
  await waitFor(() => expect(rows()[0].getAllByRole('cell')[1]).toHaveTextContent('asha@demo.inNorth Campus'))
})
