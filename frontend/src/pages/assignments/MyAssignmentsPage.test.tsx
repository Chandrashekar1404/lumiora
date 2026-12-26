import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fail, ok, sentBodies, stubApi, type Route } from '../../test/api'
import { makeAssignment, makeSubmission } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const start = async (routes: Record<string, Route> = {}) => {
  stubApi({ '/api/assignments': ok([makeAssignment()]), '/api/assignment-submissions/me': ok([]), ...routes })
  renderAt('/student/assignments', signedIn('STUDENT'))
  await screen.findByRole('heading', { level: 1, name: 'Assignments' })
}
const group = async (name: string) => within(await screen.findByRole('region', { name }))
const dialog = () => within(screen.getByRole('dialog'))
const put = (label: string, value: string) => fireEvent.change(dialog().getByLabelText(label), { target: { value } })
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

it('sorts work into to do, submitted, graded and missed', async () => {
  await start({
    '/api/assignments': ok([
      makeAssignment({ description: 'Use React', resourceUrl: 'https://example.com/task' }),
      makeAssignment({ id: 2, title: 'Handed in' }),
      makeAssignment({ id: 3, title: 'Marked' }),
      makeAssignment({ id: 4, title: 'Too late', status: 'CLOSED' }),
    ]),
    '/api/assignment-submissions/me': ok([
      makeSubmission({ id: 12, assignmentId: 2, assignmentTitle: 'Handed in', submittedAt: '2026-12-15T10:00:00' }),
      makeSubmission({ id: 13, assignmentId: 3, assignmentTitle: 'Marked', status: 'GRADED', marksAwarded: 40, feedback: 'Clear work' }),
    ]),
  })
  const todo = await group('To do')
  expect(await todo.findByText('Build a form')).toBeInTheDocument()
  expect(todo.getByText('Morning Batch · due 20 Dec, 18:00 · 50 marks')).toBeInTheDocument()
  expect(todo.getByText('Use React')).toBeInTheDocument()
  expect(todo.getByRole('link', { name: /Open the link/ })).toHaveAttribute('href', 'https://example.com/task')
  expect((await group('Submitted')).getByText('Handed in')).toBeInTheDocument()
  const graded = await group('Graded')
  expect(graded.getByText('40 of 50')).toBeInTheDocument()
  expect(graded.getByText('Clear work')).toBeInTheDocument()
  expect((await group('Closed without your answer')).getByText('Too late')).toBeInTheDocument()
})

it('a student submits an answer or a link, and needs one of them', async () => {
  await start({ 'POST /api/assignment-submissions/assignment/1': ok(makeSubmission()) })
  await click('Submit Build a form')
  await userEvent.click(dialog().getByRole('button', { name: 'Submit' }))
  expect(dialog().getByLabelText('Your answer')).toHaveAccessibleDescription('Write an answer or add a link')
  put('Link', 'example.com')
  await userEvent.click(dialog().getByRole('button', { name: 'Submit' }))
  expect(dialog().getByLabelText('Link')).toHaveAccessibleDescription('Enter a link that starts with https:// or http://')
  put('Link', 'https://example.com/mine')
  await userEvent.click(dialog().getByRole('button', { name: 'Submit' }))
  expect(await screen.findByText('Submitted Build a form')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/assignment-submissions/assignment/1')).toEqual([{ fileUrl: 'https://example.com/mine' }])
})

it('a student can replace a submission until it is graded or closed', async () => {
  await start({
    '/api/assignments': ok([makeAssignment(), makeAssignment({ id: 2, title: 'Shut', status: 'CLOSED' }), makeAssignment({ id: 3, title: 'Marked' })]),
    '/api/assignment-submissions/me': ok([
      makeSubmission(),
      makeSubmission({ id: 6, assignmentId: 2, assignmentTitle: 'Shut' }),
      makeSubmission({ id: 7, assignmentId: 3, assignmentTitle: 'Marked', status: 'GRADED', marksAwarded: 0 }),
    ]),
    'PUT /api/assignment-submissions/5/resubmit': ok(makeSubmission()),
  })
  await click('Change your answer to Build a form')
  expect(screen.getAllByRole('button', { name: /Change your answer/ })).toHaveLength(1)
  expect((await group('Graded')).getByText('0 of 50')).toBeInTheDocument()
  expect(dialog().getByLabelText('Your answer')).toHaveValue('My answer')
  put('Your answer', 'Better answer')
  await userEvent.click(dialog().getByRole('button', { name: 'Submit again' }))
  expect(await screen.findByText('Submitted Build a form')).toBeInTheDocument()
  expect(sentBodies('PUT', '/api/assignment-submissions/5/resubmit')).toEqual([{ submissionText: 'Better answer' }])
})

it('warns about a late submission after the due time', async () => {
  await start({ '/api/assignments': ok([makeAssignment({ dueDate: '2026-12-16T09:59:00' })]) })
  expect(await (await group('To do')).findByText('Overdue')).toBeInTheDocument()
  await click('Submit Build a form')
  expect(dialog().getByText('The due time has passed. This will be marked late.')).toBeInTheDocument()
})

it('never lists submitted work as missing when submissions fail to load', async () => {
  await start({ '/api/assignment-submissions/me': fail() })
  expect(await screen.findByText("Couldn't load this.")).toBeInTheDocument()
  expect(screen.queryByText('Build a form')).not.toBeInTheDocument()
})

it('says when there is nothing to do', async () => {
  await start({ '/api/assignments': ok([]) })
  expect(await screen.findByText('Nothing to submit')).toBeInTheDocument()
})
