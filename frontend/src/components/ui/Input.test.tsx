import { render, screen } from '@testing-library/react'
import { Input } from './Input'

it('links label to input', () => {
  render(<Input label="Email" />)
  expect(screen.getByLabelText('Email')).toBeInTheDocument()
})

it('announces errors', () => {
  render(<Input label="Email" error="Invalid email format" />)
  const input = screen.getByLabelText('Email')
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(input).toHaveAccessibleDescription('Invalid email format')
  expect(input).toHaveClass('border-danger')
})

it('shows the hint when there is no error', () => {
  render(<Input label="Phone" hint="10 digits" />)
  expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('10 digits')
})

it('has an accent focus ring', () => {
  render(<Input label="Name" />)
  expect(screen.getByLabelText('Name')).toHaveClass('focus-visible:ring-accent')
})
