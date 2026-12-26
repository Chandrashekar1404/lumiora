import { render, screen } from '@testing-library/react'
import { ToastProvider } from '../components/ui'
import { Gallery } from './Gallery'

it('renders every component section under a page title', () => {
  render(<ToastProvider><Gallery /></ToastProvider>)
  expect(screen.getByRole('heading', { level: 1, name: 'Components' })).toBeInTheDocument()
  for (const name of ['Buttons', 'Badges', 'Inputs', 'Dialogs and messages', 'Cards and stats', 'Table', 'Empty state']) {
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
  }
})
