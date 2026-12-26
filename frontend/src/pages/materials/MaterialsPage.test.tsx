import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '../../api/types'
import { ok, sentBodies, stubApi, type Route } from '../../test/api'
import { makeBatch, makeMaterial, pageOf } from '../../test/fixtures'
import { renderAt, signedIn } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const courseWide = makeMaterial({ id: 2, title: 'Welcome video', type: 'VIDEO', batchId: null, batchName: null, resourceUrl: 'https://example.com/v' })

const start = async (routes: Record<string, Route> = {}, role: Role = 'TRAINER') => {
  stubApi({
    '/api/materials': ok([makeMaterial({ description: 'Read chapter 1' }), courseWide]),
    '/api/batches?status=UPCOMING': ok(pageOf([])),
    '/api/batches?status=ONGOING': ok(pageOf([makeBatch({ status: 'ONGOING' })])),
    ...routes,
  })
  renderAt(`/${role.toLowerCase()}/materials`, signedIn(role))
  await screen.findByText('React notes')
}
const row = (title: string) => within(screen.getByText(title).closest('tr')!)
const dialog = () => within(screen.getByRole('dialog'))
const field = (label: string) => dialog().getByLabelText(label)
const put = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const press = (name: string) => userEvent.click(dialog().getByRole('button', { name }))
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

it('lists materials with their batch or course, newest first, and filters them', async () => {
  await start()
  expect(screen.getAllByRole('row')[1]).toHaveTextContent('Welcome video')
  for (const text of ['Morning Batch', 'PDF', 'Read chapter 1']) expect(row('React notes').getByText(text)).toBeInTheDocument()
  expect(row('Welcome video').getByText('Everyone in Full Stack Java')).toBeInTheDocument()
  expect(row('React notes').getByRole('link')).toHaveAttribute('href', 'https://example.com/react')
  fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'VIDEO' } })
  await waitFor(() => expect(screen.queryByText('React notes')).not.toBeInTheDocument())
  fireEvent.change(screen.getByLabelText('Search materials'), { target: { value: 'react' } })
  expect(await screen.findByText('No materials match these filters')).toBeInTheDocument()
})

it("adds a material for one of the trainer's batches", async () => {
  await start({ 'POST /api/materials': ok(makeMaterial()) })
  await click('Add material')
  await dialog().findByRole('option', { name: 'Morning Batch' })
  put('Batch', '1')
  put('Title', 'Slides')
  put('Type', 'PRESENTATION')
  put('Link', 'https://example.com/slides')
  await press('Add material')
  expect(await screen.findByText('Added Slides')).toBeInTheDocument()
  expect(sentBodies('POST', '/api/materials')).toEqual([
    { organizationId: 1, batchId: 1, title: 'Slides', type: 'PRESENTATION', resourceUrl: 'https://example.com/slides' },
  ])
})

it('refuses a link that is not http or https', async () => {
  await start()
  await click('Add material')
  put('Link', 'javascript:alert(1)')
  await press('Add material')
  expect(field('Link')).toHaveAccessibleDescription('Enter a link that starts with https:// or http://')
  expect(field('Title')).toHaveAccessibleDescription('Title is required')
  expect(field('Type')).toHaveAccessibleDescription('Type is required')
  expect(sentBodies('POST', '/api/materials')).toEqual([])
})

it('edit keeps the batch and sends only what changed', async () => {
  await start({ 'PUT /api/materials/1': ok(makeMaterial()) })
  await click('Edit React notes')
  expect(field('Batch')).toBeDisabled()
  put('Description', '')
  await press('Save changes')
  await screen.findByText('Saved changes to React notes')
  expect(sentBodies('PUT', '/api/materials/1')).toEqual([{ description: '' }])
})

it('course-wide materials have no actions for a trainer', async () => {
  await start()
  expect(row('React notes').getAllByRole('button')).toHaveLength(2)
  expect(row('Welcome video').queryByRole('button')).not.toBeInTheDocument()
})

it('a student sees links and no actions', async () => {
  await start({}, 'STUDENT')
  expect(row('React notes').getByRole('link')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Add|Edit|Remove/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument()
})

it("removing warns that it can't be undone", async () => {
  await start({ 'DELETE /api/materials/1': ok(null) })
  await click('Remove React notes')
  expect(dialog().getByText("Students no longer see it. This can't be undone.")).toBeInTheDocument()
  await press('Remove')
  expect(await screen.findByText('Removed React notes')).toBeInTheDocument()
})
