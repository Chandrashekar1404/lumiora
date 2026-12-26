import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { ToastProvider } from '../components/ui'
import { Gallery } from './Gallery'
import { testQueryClient } from '../test/renderApp'

it('renders every component section under a page title', () => {
  render(<QueryClientProvider client={testQueryClient()}><ToastProvider><Gallery /></ToastProvider></QueryClientProvider>)
  expect(screen.getByRole('heading', { level: 1, name: 'Components' })).toBeInTheDocument()
  for (const name of ['Buttons', 'Badges', 'Inputs', 'Dialogs and messages', 'Cards and stats', 'Table', 'Empty state']) {
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
  }
})
