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
