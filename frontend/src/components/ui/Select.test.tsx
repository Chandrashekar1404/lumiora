import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Select } from './Select'

const options = [{ value: 'ADMIN', label: 'Admin' }, { value: 'TRAINER', label: 'Trainer' }]

it('links label, options and error', async () => {
  const onChange = vi.fn()
  render(<Select label="Role" options={options} placeholder="Choose a role" error="Role is required" value="" onChange={onChange} />)
  const select = screen.getByRole('combobox', { name: 'Role' })
  expect(select).toBeInvalid()
  expect(select).toHaveAccessibleDescription('Role is required')
  expect([...select.querySelectorAll('option')].map(o => o.textContent)).toEqual(['Choose a role', 'Admin', 'Trainer'])
  await userEvent.selectOptions(select, 'Trainer')
  expect(onChange).toHaveBeenCalled()
})
