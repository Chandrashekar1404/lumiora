import { render, screen } from '@testing-library/react'
import { StatTile } from './StatTile'

it('shows label, value and an upward trend in green', () => {
  render(<StatTile label="Collected this month" value="₹4,20,000" delta={{ value: '+12%', trend: 'up' }} />)
  expect(screen.getByText('Collected this month')).toHaveClass('text-ink-muted')
  expect(screen.getByText('₹4,20,000')).toBeInTheDocument()
  expect(screen.getByText('+12%')).toHaveClass('text-success')
})

it('shows a downward trend in red', () => {
  render(<StatTile label="Attendance" value="81%" delta={{ value: '-3%', trend: 'down' }} />)
  expect(screen.getByText('-3%')).toHaveClass('text-danger')
})
