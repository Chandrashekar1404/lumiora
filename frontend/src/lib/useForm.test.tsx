import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApiError } from '../api/client'
import { Input } from '../components/ui'
import { useForm } from './useForm'

function Form({ send, onDone = () => {} }: { send: (v: { name: string; phone: string }) => Promise<unknown>; onDone?: () => void }) {
  const form = useForm({
    initial: { name: '', phone: '' },
    validate: v => ({ name: v.name ? undefined : 'Name is required', phone: v.phone ? undefined : 'Phone is required' }),
    send,
    onDone,
  })
  return (
    <form {...form.formProps}>
      <Input label="Name" {...form.field('name')} />
      <Input label="Phone" {...form.field('phone')} />
      {form.formError && <p role="alert">{form.formError}</p>}
      <button>Save</button>
    </form>
  )
}
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save' }))

it('shows every problem, focuses the first and sends nothing', async () => {
  const send = vi.fn()
  render(<Form send={send} />)
  await save()
  expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Name is required')
  expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('Phone is required')
  expect(screen.getByLabelText('Name')).toHaveFocus()
  expect(send).not.toHaveBeenCalled()
})

it('sends trimmed values, and puts a refused field under that field with focus on it', async () => {
  const send = vi.fn()
    .mockRejectedValueOnce(new ApiError(400, 'Validation failed', { phone: 'Phone must be 7-15 digits' }))
    .mockResolvedValueOnce(undefined)
  const onDone = vi.fn()
  render(<Form send={send} onDone={onDone} />)
  await userEvent.type(screen.getByLabelText('Name'), ' Asha ')
  await userEvent.type(screen.getByLabelText('Phone'), '12')
  await save()
  expect(send).toHaveBeenLastCalledWith({ name: 'Asha', phone: '12' })
  expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('Phone must be 7-15 digits')
  expect(screen.getByLabelText('Phone')).toHaveFocus()
  expect(onDone).not.toHaveBeenCalled()
  await save()
  expect(onDone).toHaveBeenCalledTimes(1)
})
