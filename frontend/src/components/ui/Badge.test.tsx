import { render, screen } from '@testing-library/react'
import { Badge } from './Badge'

it('has no fill, a hairline border and a coloured dot', () => {
  render(<Badge status="success">Paid</Badge>)
  const badge = screen.getByText('Paid').closest('[data-badge]')!
  expect(badge).toHaveClass('border', 'border-line', 'text-ink')
  expect(badge.className).not.toMatch(/\bbg-(success|warning|danger|accent)\b/)
  expect(badge.querySelector('[data-dot]')).toHaveClass('bg-success')
})

it('defaults to a neutral grey dot', () => {
  render(<Badge>Draft</Badge>)
  const badge = screen.getByText('Draft').closest('[data-badge]')!
  expect(badge.querySelector('[data-dot]')).toHaveClass('bg-ink-muted')
})

it('truncates long text instead of overflowing', () => {
  render(<Badge>Awaiting verification from accounts</Badge>)
  expect(screen.getByText(/Awaiting/)).toHaveClass('truncate')
})
