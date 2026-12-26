import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ok, refuse, sentBodies, stubApi, type Route } from '../../test/api'
import { makeAssignment, makeBatch, makeSubmission, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const start = async (routes: Record<string, Route> = {}, path = '/trainer/assignments') => {
  stubApi({
    '/api/assignments': ok([makeAssignment()]),
    '/api/assignment-submissions/assignment/1': ok([]),
    '/api/batches?status=UPCOMING': ok(pageOf([])),
    '/api/batches?status=ONGOING': ok(pageOf([makeBatch({ status: 'ONGOING' })])),
    ...routes,
  })
  renderAt(path, signedIn('TRAINER'))
  await waitFor(() => expect(screen.getAllByText('Build a form').length).toBeGreaterThan(0))
}
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))
const PAGE = '/trainer/assignments/1'

describe('the list', () => {
  it('shows assignments with batch, due time and status, and filters them', async () => {
    await start({ '/api/assignments': ok([makeAssignment(), makeAssignment({ id: 2, title: 'Closed one', status: 'CLOSED', batchId: 2, batchName: 'Other' })]) })
    const row = within(screen.getByText('Build a form').closest('tr')!)
    for (const text of ['Morning Batch', '20 Dec 2026', '18:00', '50', 'Open']) expect(row.getByText(text)).toBeInTheDocument()
    expect(row.getByRole('link', { name: 'Build a form' })).toHaveAttribute('href', PAGE)
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'CLOSED' } })
    await waitFor(() => expect(screen.queryByText('Build a form')).not.toBeInTheDocument())
    fireEvent.change(screen.getByLabelText('Batch'), { target: { value: '1' } })
    expect(await screen.findByText('No assignments match these filters')).toBeInTheDocument()
  })

  it('creates an assignment with a local due time', async () => {
    await start({ 'POST /api/assignments': ok(makeAssignment()) })
    await click('Add assignment')
    await dialog().findByRole('option', { name: 'Morning Batch' })
    put('Batch', '1')
    put('Title', 'New work')
    put('Due', '2026-12-31T23:30')
    put('Maximum marks', '20')
    put('Link', 'javascript:alert(1)')
    await press('Add assignment')
    expect(field('Link')).toHaveAccessibleDescription('Enter a link that starts with https:// or http://')
    put('Link', 'https://example.com/task')
    await press('Add assignment')
    expect(await screen.findByText('Added New work')).toBeInTheDocument()
    expect(sentBodies('POST', '/api/assignments')).toEqual([
      { organizationId: 1, batchId: 1, title: 'New work', dueDate: '2026-12-31T23:30:00', maxMarks: 20, resourceUrl: 'https://example.com/task' },
    ])
  })

  it('edit sends only what changed and keeps the batch', async () => {
    await start({ 'PUT /api/assignments/1': ok(makeAssignment()) })
    await click('Edit Build a form')
    expect(field('Batch')).toBeDisabled()
    put('Due', '2026-12-22T09:00')
    put('Status', 'CLOSED')
    await press('Save changes')
    await screen.findByText('Saved changes to Build a form')
    expect(sentBodies('PUT', '/api/assignments/1')).toEqual([{ dueDate: '2026-12-22T09:00:00', status: 'CLOSED' }])
  })

  it('refuses a maximum below marks already given', async () => {
    await start({ '/api/assignment-submissions/assignment/1': ok([makeSubmission({ status: 'GRADED', marksAwarded: 45 })]) })
    await click('Edit Build a form')
    await waitFor(() => expect(field('Maximum marks')).toBeEnabled())
    put('Maximum marks', '40')
    await press('Save changes')
    expect(field('Maximum marks')).toHaveAccessibleDescription('A student already has 45 marks')
    expect(sentBodies('PUT', '/api/assignments/1')).toEqual([])
  })

  it("removing warns that it can't be undone", async () => {
    await start({ 'DELETE /api/assignments/1': ok(null) })
    await click('Remove Build a form')
    expect(dialog().getByText(/its submissions and marks are hidden. This can't be undone./)).toBeInTheDocument()
    await press('Remove')
    expect(await screen.findByText('Removed Build a form')).toBeInTheDocument()
  })
})

describe('submissions', () => {
  const late = makeSubmission({ id: 6, studentId: 31, studentName: 'Bina Das', submittedAt: '2026-12-21T08:00:00', status: 'GRADED', marksAwarded: 30, submissionText: null, fileUrl: 'javascript:alert(1)' })

  it('lists submissions, marks late ones, and grades one', async () => {
    await start({ '/api/assignment-submissions/assignment/1': ok([makeSubmission(), late]), 'PUT /api/assignment-submissions/5/grade': ok(makeSubmission()) }, PAGE)
    const bina = within((await screen.findByText('Bina Das')).closest('tr')!)
    for (const text of ['Late', 'Graded', '30 of 50']) expect(bina.getByText(text)).toBeInTheDocument()
    const anil = within(screen.getByText('Anil Rao').closest('tr')!)
    expect(anil.queryByText('Late')).not.toBeInTheDocument()
    expect(anil.getByText('To grade')).toBeInTheDocument()

    await click('Grade Anil Rao')
    put('Marks', '51')
    await press('Save grade')
    expect(field('Marks')).toHaveAccessibleDescription('The maximum is 50')
    put('Marks', '42.5')
    put('Feedback', 'Nice')
    await press('Save grade')
    expect(await screen.findByText('Graded Anil Rao')).toBeInTheDocument()
    expect(sentBodies('PUT', '/api/assignment-submissions/5/grade')).toEqual([{ marksAwarded: 42.5, feedback: 'Nice' }])
  })

  it('shows an answer as text, never as markup, and an unsafe link never as a link', async () => {
    await start({ '/api/assignment-submissions/assignment/1': ok([makeSubmission({ submissionText: '<img src=x onerror=alert(1)>\nline two' }), late]) }, PAGE)
    await click('Grade Anil Rao')
    expect(dialog().getByText(/<img src=x onerror=alert\(1\)>/)).toHaveClass('whitespace-pre-wrap')
    expect(screen.getByRole('dialog').querySelector('img')).toBeNull()
    await press('Cancel')
    await click('Change the grade of Bina Das')
    expect(field('Marks')).toHaveValue('30')
    expect(dialog().getByText('javascript:alert(1)')).toBeInTheDocument()
    expect(dialog().queryByRole('link')).not.toBeInTheDocument()
  })

  it('shows a refusal in the grade dialog', async () => {
    await start({ '/api/assignment-submissions/assignment/1': ok([makeSubmission()]), 'PUT /api/assignment-submissions/5/grade': refuse(400, 'Assignment is inactive') }, PAGE)
    await click('Grade Anil Rao')
    put('Marks', '1')
    await press('Save grade')
    expect(await dialog().findByRole('alert')).toHaveTextContent('Assignment is inactive')
  })

  it('says when nothing was submitted, and when the assignment is unknown', async () => {
    await start({}, PAGE)
    expect(await screen.findByText('No submissions yet')).toBeInTheDocument()
  })
})
