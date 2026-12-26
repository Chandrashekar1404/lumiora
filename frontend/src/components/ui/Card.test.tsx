import { render, screen } from '@testing-library/react'
import { Card } from './Card'

it('renders title as a heading and the actions slot', () => {
  render(<Card title="Fee collection" actions={<button>Export</button>}>x</Card>)
  expect(screen.getByRole('heading', { name: 'Fee collection' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument()
})

it('is a white surface with a hairline border', () => {
  render(<Card>body</Card>)
  expect(screen.getByText('body').closest('section')).toHaveClass('bg-surface', 'border', 'border-line')
})

it('is a region named by its title, with an optional subtitle', () => {
  render(<Card title="Enrollments" subtitle="Last 6 months">x</Card>)
  expect(screen.getByRole('region', { name: 'Enrollments' })).toHaveTextContent('Last 6 months')
})

it('wraps a long subtitle instead of cutting it off', () => {
  render(<Card title="Attendance to mark" subtitle="Running batches with nothing recorded today">x</Card>)
  expect(screen.getByText('Running batches with nothing recorded today')).not.toHaveClass('truncate')
})
