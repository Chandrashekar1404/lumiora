import { render, screen } from '@testing-library/react'
import { EmptyState } from './EmptyState'

it('renders title, description and action', () => {
  render(<EmptyState title="No batches yet" description="Create a batch to start." action={<button>New batch</button>} />)
  expect(screen.getByText('No batches yet')).toBeInTheDocument()
  expect(screen.getByText('Create a batch to start.')).toHaveClass('text-ink-muted')
  expect(screen.getByRole('button', { name: 'New batch' })).toBeInTheDocument()
})
