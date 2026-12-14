import { render, screen } from '@testing-library/react'
import { Gallery } from './Gallery'

it('renders every component section under a page title', () => {
  render(<Gallery />)
  expect(screen.getByRole('heading', { level: 1, name: 'Components' })).toBeInTheDocument()
  for (const name of ['Buttons', 'Badges', 'Inputs', 'Cards and stats', 'Table', 'Empty state']) {
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
  }
})
