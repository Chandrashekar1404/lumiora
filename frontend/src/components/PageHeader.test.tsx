import { render, screen } from '@testing-library/react'
import { PageHeader } from './PageHeader'

it('wraps a long subtitle instead of cutting off what needs attention', () => {
  render(<PageHeader title="Dashboard" subtitle="Saturday, 26 December 2026 · Fee overdue since 10 Dec 2026" />)
  expect(screen.getByText(/Fee overdue since/)).not.toHaveClass('truncate')
})
