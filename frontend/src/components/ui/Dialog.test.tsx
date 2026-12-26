import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'

function Host({ busy }: { busy?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Dialog title="Edit user" busy={busy} onClose={() => setOpen(false)}>
          <input aria-label="First name" />
        </Dialog>
      )}
    </>
  )
}

const openHost = async (busy?: boolean) => {
  render(<Host busy={busy} />)
  await userEvent.click(screen.getByRole('button', { name: 'Open' }))
}

describe('Dialog', () => {
  it('is named by its title and starts in the first field', async () => {
    await openHost()
    expect(screen.getByRole('dialog', { name: 'Edit user' })).toBeInTheDocument()
    expect(screen.getByLabelText('First name')).toHaveFocus()
  })

  it.each([
    ['Escape', () => userEvent.keyboard('{Escape}')],
    ['the close button', () => userEvent.click(screen.getByRole('button', { name: 'Close' }))],
  ])('closes on %s and returns focus to the button that opened it', async (_, close) => {
    await openHost()
    await close()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
  })

  it('does not close while busy', async () => {
    await openHost(true)
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})

describe('ConfirmDialog', () => {
  const show = (onConfirm: () => Promise<unknown>) => {
    const onClose = vi.fn()
    render(<ConfirmDialog title="Deactivate Asha?" description="They will be signed out." confirmLabel="Deactivate" danger onConfirm={onConfirm} onClose={onClose} />)
    return onClose
  }

  it('starts on Cancel, so Enter does not confirm by accident', () => {
    show(async () => {})
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('calls the action once on a double click, then closes', async () => {
    let finish = () => {}
    const action = vi.fn(() => new Promise<void>(resolve => { finish = resolve }))
    const onClose = show(action)
    await userEvent.dblClick(screen.getByRole('button', { name: 'Deactivate' }))
    expect(action).toHaveBeenCalledTimes(1)
    finish()
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
  })

  it('stays open and shows the reason when the action fails', async () => {
    const onClose = show(async () => { throw new ApiError(409, 'Already inactive') })
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Already inactive')
    expect(onClose).not.toHaveBeenCalled()
  })
})
