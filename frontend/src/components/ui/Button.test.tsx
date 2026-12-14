import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Button } from './Button'

it('primary uses the accent background', () => {
  render(<Button>Save</Button>)
  expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('bg-accent')
})

it('defaults to type="button"', () => {
  render(<Button>Save</Button>)
  expect(screen.getByRole('button')).toHaveAttribute('type', 'button')
})

it('loading disables the button, sets aria-busy and ignores clicks', async () => {
  const onClick = vi.fn()
  render(<Button loading onClick={onClick}>Pay</Button>)
  const btn = screen.getByRole('button')
  expect(btn).toBeDisabled()
  expect(btn).toHaveAttribute('aria-busy', 'true')
  await userEvent.click(btn)
  expect(onClick).not.toHaveBeenCalled()
})

it('has a visible accent focus ring', () => {
  render(<Button>Go</Button>)
  expect(screen.getByRole('button')).toHaveClass('focus-visible:ring-2', 'focus-visible:ring-accent')
})

it('secondary is a surface button with a line border', () => {
  render(<Button variant="secondary">Cancel</Button>)
  expect(screen.getByRole('button')).toHaveClass('bg-surface', 'border-line', 'text-ink')
})

it('danger uses the danger background', () => {
  render(<Button variant="danger">Delete</Button>)
  expect(screen.getByRole('button')).toHaveClass('bg-danger')
})
