import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeCertificate, makeEnrollment, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'
import { saveBlob } from '../../lib/saveBlob'

vi.mock('../../lib/saveBlob', () => ({ saveBlob: vi.fn() }))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(saveBlob).mockClear()
})

const start = async (routes: Record<string, Route> = {}, role: Role = 'ADMIN') => {
  const calls = stubApi({
    '/api/certificates': ok([makeCertificate()]),
    '/api/batches': ok(pageOf([makeBatch()])),
    '/api/enrollments': ok(pageOf([makeEnrollment({ status: 'COMPLETED' }), makeEnrollment({ id: 2, status: 'COMPLETED', studentName: 'Ravi Teja', studentEmail: 'ravi@demo.in' })])),
    ...routes,
  })
  renderAt(`/${role.toLowerCase()}/certificates`, signedIn(role))
  await screen.findByText('LUM-2026-ABC123DEF456')
  return calls
}
const dialog = () => within(screen.getByRole('dialog'))
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const chooseBatch = async () => {
  await click('Issue certificate')
  await userEvent.type(dialog().getByLabelText('Batch'), 'morn')
  await userEvent.click(await dialog().findByRole('option', { name: /Morning Batch/ }))
}

it('lists certificates and finds them by student, course or number', async () => {
  await start({ '/api/certificates': ok([makeCertificate(), makeCertificate({ id: 2, certificateNumber: 'LUM-2026-ZZZ', studentName: 'Ravi Teja' })]) })
  const row = within(screen.getByText('Meena Rao').closest('tr')!)
  for (const text of ['meena@demo.in', 'Full Stack Java', 'Morning Batch', '20 Dec 2026']) expect(row.getByText(text)).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Search certificates'), { target: { value: 'zzz' } })
  await waitFor(() => expect(screen.queryByText('Meena Rao')).not.toBeInTheDocument())
  expect(screen.getByText('Ravi Teja')).toBeInTheDocument()
})

it('issues a certificate for a completed enrollment without one', async () => {
  const calls = await start({ 'POST /api/certificates': ok(makeCertificate({ id: 3 })) })
  await chooseBatch()
  await dialog().findByRole('option', { name: 'Ravi Teja (ravi@demo.in)' })
  expect(dialog().queryByRole('option', { name: /Meena Rao/ })).not.toBeInTheDocument()
  expect(calls).toContain('/api/enrollments?batchId=1&status=COMPLETED&size=100')
  await press('Issue certificate')
  expect(dialog().getByLabelText('Student')).toHaveAccessibleDescription('Student is required')
  fireEvent.change(dialog().getByLabelText('Student'), { target: { value: '2' } })
  fireEvent.change(dialog().getByLabelText('Achievement'), { target: { value: 'Best project' } })
  await press('Issue certificate')
  expect(await screen.findByText('Issued a certificate to Ravi Teja')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/certificates')).toEqual([{ enrollmentId: 2, achievement: 'Best project' }])
})

it('explains when nobody can get one', async () => {
  await start({ '/api/enrollments': ok(pageOf([makeEnrollment({ status: 'COMPLETED' })])) })
  await chooseBatch()
  expect(await dialog().findByText('No one in this batch has completed it without a certificate. Mark enrollments as completed first.')).toBeInTheDocument()
  expect(dialog().getByRole('button', { name: 'Issue certificate' })).toBeInTheDocument()
})

it('shows why the backend refuses, e.g. after an earlier one was revoked', async () => {
  await start({ 'POST /api/certificates': refuse(400, 'A certificate has already been issued for this enrollment') })
  await chooseBatch()
  await dialog().findByRole('option', { name: /Ravi Teja/ })
  fireEvent.change(dialog().getByLabelText('Student'), { target: { value: '2' } })
  await press('Issue certificate')
  expect(await dialog().findByRole('alert')).toHaveTextContent('A certificate has already been issued for this enrollment')
})

it('revoking says it is final', async () => {
  await start({ 'DELETE /api/certificates/1': ok(null) })
  await click('Revoke the certificate of Meena Rao')
  expect(dialog().getByText(/This can't be undone, and no new certificate can be issued for this enrollment./)).toBeInTheDocument()
  await press('Revoke')
  expect(await screen.findByText('Revoked the certificate of Meena Rao')).toBeInTheDocument()
})

it('downloads the PDF under its number', async () => {
  const calls = await start({ '/api/certificates/1/pdf': ok('pdf') })
  await click('Download the certificate of Meena Rao')
  await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.anything(), 'LUM-2026-ABC123DEF456.pdf'))
  expect(calls).toContain('/api/certificates/1/pdf')
})

it("a refused download shows the backend's reason", async () => {
  await start({ '/api/certificates/1/pdf': refuse(409, 'Revoked certificates cannot be downloaded') })
  await click('Download the certificate of Meena Rao')
  expect(await screen.findByRole('alert')).toHaveTextContent('Revoked certificates cannot be downloaded')
  expect(saveBlob).not.toHaveBeenCalled()
})

it('a student sees their own certificates with a download only', async () => {
  await start({}, 'STUDENT')
  expect(screen.getByRole('button', { name: 'Download the certificate for Full Stack Java' })).toBeInTheDocument()
  expect(screen.getByText('With distinction')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Issue|Revoke/ })).not.toBeInTheDocument()
})
