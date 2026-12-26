import { render, screen } from '@testing-library/react'
import { ExternalLink } from './ExternalLink'

it('opens a web link in a new tab without handing over this one', () => {
  render(<ExternalLink href="https://example.com/a">Notes</ExternalLink>)
  const link = screen.getByRole('link', { name: 'Notes (opens in a new tab)' })
  expect(link).toHaveAttribute('href', 'https://example.com/a')
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})

it.each(['javascript:alert(1)', 'data:text/html,x', '/relative'])('shows %s as text only', href => {
  const { container } = render(<ExternalLink href={href}>Notes</ExternalLink>)
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  expect(container).toHaveTextContent(href)
})
