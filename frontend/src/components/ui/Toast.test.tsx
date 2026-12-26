import { act, fireEvent, render, screen } from '@testing-library/react'
import { ToastProvider } from './Toast'
import { useToast } from './toastContext'

function Save() {
  const toast = useToast()
  return <button onClick={() => toast('Saved changes')}>Save</button>
}

it('announces the message, then takes it away after 5 seconds', () => {
  vi.useFakeTimers()
  try {
    render(<ToastProvider><Save /></ToastProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('status')).toHaveTextContent('Saved changes')
    act(() => vi.advanceTimersByTime(4900))
    expect(screen.getByRole('status')).toHaveTextContent('Saved changes')
    act(() => vi.advanceTimersByTime(200))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  } finally {
    vi.useRealTimers()
  }
})
