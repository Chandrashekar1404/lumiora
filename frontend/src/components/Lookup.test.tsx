import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { testQueryClient } from '../test/renderApp'
import { Lookup, type LookupOption, type LookupResult } from './Lookup'
import { Dialog } from './ui'

const names = ['Asha', 'Bala', 'Chitra']
const find = (search: string): LookupResult<LookupOption> => {
  const options = names.filter(n => n.toLowerCase().includes(search.toLowerCase())).map(n => ({ value: n, label: n, detail: `${n}@demo.in`, disabled: n === 'Bala' }))
  return { options, total: options.length }
}

function setup(load: (search: string) => Promise<LookupResult<LookupOption>> = async s => find(s), inDialog = false) {
  const onSelect = vi.fn()
  const onSubmit = vi.fn(e => e.preventDefault())
  const onClose = vi.fn()
  const loadSpy = vi.fn(load)
  function Host() {
    const [selected, setSelected] = useState<LookupOption | null>(null)
    const form = (
      <form onSubmit={onSubmit}>
        <Lookup label="Student" queryKey={['test']} load={loadSpy} selected={selected} onSelect={o => { onSelect(o); setSelected(o) }} />
        <button>Send</button>
      </form>
    )
    return inDialog ? <Dialog title="Enroll" onClose={onClose}>{form}</Dialog> : form
  }
  render(<QueryClientProvider client={testQueryClient()}><Host /></QueryClientProvider>)
  return { box: screen.getByRole('combobox', { name: 'Student' }), onSelect, onSubmit, onClose, loadSpy }
}

it('finds by typing after a pause and picks with the keyboard, without submitting the form', async () => {
  const { box, onSelect, onSubmit, loadSpy } = setup()
  await userEvent.type(box, 'a')
  await screen.findByRole('option', { name: /Asha/ })
  await userEvent.keyboard('{ArrowDown}')
  // Bala can't be picked, so the arrow skips to Chitra.
  expect(box).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: /Chitra/ }).id)
  await userEvent.keyboard('{Enter}')
  expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ value: 'Chitra' }))
  expect(box).toHaveValue('Chitra')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(onSubmit).not.toHaveBeenCalled()
  expect(loadSpy.mock.calls.map(c => c[0])).toEqual(['', 'a'])
})

it('Enter does not pick a result of an older search', async () => {
  const { box, onSelect, onSubmit } = setup()
  await userEvent.click(box)
  await screen.findByRole('option', { name: /Asha/ })
  await userEvent.type(box, 'chi{Enter}')
  expect(onSelect).not.toHaveBeenCalled()
  expect(onSubmit).not.toHaveBeenCalled()
})

it('Escape closes the list but not the dialog', async () => {
  const { box, onClose } = setup(undefined, true)
  await userEvent.click(box)
  await screen.findByRole('listbox')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
})

it('changing the text clears the choice', async () => {
  const { box, onSelect } = setup()
  await userEvent.click(box)
  await userEvent.click(await screen.findByRole('option', { name: /Asha/ }))
  expect(box).toHaveValue('Asha')
  await userEvent.type(box, '{Backspace}')
  expect(onSelect).toHaveBeenLastCalledWith(null)
  expect(box).toHaveValue('Ash')
})

it("a disabled option can't be picked", async () => {
  const { box, onSelect } = setup()
  await userEvent.click(box)
  const bala = await screen.findByRole('option', { name: /Bala/ })
  expect(bala).toHaveAttribute('aria-disabled', 'true')
  await userEvent.click(bala)
  expect(onSelect).not.toHaveBeenCalled()
})

it('says when nothing matches and when more exist', async () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ value: String(i), label: `Student ${i}` }))
  const { box } = setup(async s => (s ? { options: [], total: 0 } : { options: many, total: 30 }))
  await userEvent.click(box)
  await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8))
  expect(screen.getByRole('status')).toHaveTextContent('22 more. Keep typing to narrow the list.')
  await userEvent.type(box, 'zz')
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Nothing matches'))
})

it('says when loading failed', async () => {
  const { box } = setup(async () => { throw new Error('down') })
  await userEvent.click(box)
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent("Couldn't load the list. Change the text to try again."))
})
