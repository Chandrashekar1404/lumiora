import { screen } from '@testing-library/react'
import { fail, ok, refuse, stubApi, type Route } from '../../test/api'
import { fakeAuth, renderAt, signedIn } from '../../test/renderApp'
import { tokens } from '../../auth/tokens'

afterEach(() => {
  tokens.clear()
  vi.unstubAllGlobals()
})

const found = {
  certificateNumber: 'LUM-2026-ABC', valid: true, status: 'ISSUED', studentName: 'Meena Rao', courseName: 'Full Stack Java',
  batchName: 'Morning Batch', organizationName: 'Demo Institute', issueDate: '2026-12-20', achievement: null,
}
const open = (route: Route, auth = fakeAuth()) => {
  const calls = stubApi({ '/api/certificates/verify/LUM-2026-ABC': route })
  renderAt('/verify/LUM-2026-ABC', auth)
  return calls
}

it('shows a valid certificate to anyone, without sending a token', async () => {
  tokens.set('access-0', 'refresh-0')
  open(ok(found))
  expect(await screen.findByRole('heading', { level: 1, name: 'Valid certificate' })).toBeInTheDocument()
  for (const text of ['Meena Rao', 'Full Stack Java', 'Demo Institute', '20 Dec 2026', 'LUM-2026-ABC']) expect(screen.getByText(text)).toBeInTheDocument()
  expect(new Headers(vi.mocked(fetch).mock.calls[0][1]?.headers).get('Authorization')).toBeNull()
})

it('works while signed in too', async () => {
  open(ok(found), signedIn('ADMIN'))
  expect(await screen.findByText('Valid certificate')).toBeInTheDocument()
})

it('tells a revoked certificate apart', async () => {
  open(ok({ ...found, valid: false, status: 'REVOKED' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'This certificate was revoked' })).toBeInTheDocument()
  expect(screen.getByText('Meena Rao')).toBeInTheDocument()
})

it('tells an unknown number apart, and a failure from both', async () => {
  open(refuse(404, 'Certificate not found'))
  expect(await screen.findByRole('heading', { level: 1, name: 'No certificate has this number' })).toBeInTheDocument()
})

it('a failure is not a verdict', async () => {
  open(fail(500))
  expect(await screen.findByText("Couldn't load this.")).toBeInTheDocument()
  expect(screen.queryByText('No certificate has this number')).not.toBeInTheDocument()
})
