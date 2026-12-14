import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { ForgotPasswordPage } from './ForgotPasswordPage'
import { ResetPasswordPage } from './ResetPasswordPage'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function LoginProbe() {
  const state = useLocation().state as { notice?: string } | null
  return <p>login notice: {state?.notice}</p>
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/login" element={<LoginProbe />} />
      </Routes>
    </MemoryRouter>,
  )
}

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(json(200, { success: true, message: 'ok', timestamp: '' }))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const body = (i = 0) => JSON.parse((fetchMock.mock.calls[i][1] as RequestInit).body as string)

it('forgot password sends the email and always shows the same confirmation', async () => {
  renderAt('/forgot-password')
  expect(screen.getByRole('heading', { level: 1, name: 'Reset your password' })).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Email'), 'asha@lumiora.com')
  await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
  expect(await screen.findByRole('status')).toHaveTextContent("If an account exists for that email, we've sent a reset link.")
  expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/auth\/forgot-password$/)
  expect(body()).toEqual({ email: 'asha@lumiora.com' })
  expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute('href', '/login')
})

it('forgot password asks for an email before calling the API', async () => {
  renderAt('/forgot-password')
  await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter your email')
  expect(fetchMock).not.toHaveBeenCalled()
})

it('reset page without a token shows an invalid-link message and a way forward', () => {
  renderAt('/reset-password')
  expect(screen.getByRole('heading', { name: 'This reset link is not valid' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Request a new link' })).toHaveAttribute('href', '/forgot-password')
})

it('reset checks the rule and that both passwords match before calling the API', async () => {
  renderAt('/reset-password?token=abc')
  await userEvent.type(screen.getByLabelText('New password'), 'short')
  await userEvent.type(screen.getByLabelText('Confirm new password'), 'different')
  await userEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  expect(screen.getByLabelText('New password')).toHaveAccessibleDescription('At least 8 characters, with a letter and a number.')
  expect(screen.getByLabelText('New password')).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByLabelText('Confirm new password')).toHaveAccessibleDescription("Passwords don't match")
  expect(fetchMock).not.toHaveBeenCalled()
})

it('successful reset sends the token and goes to /login with a notice', async () => {
  renderAt('/reset-password?token=abc')
  await userEvent.type(screen.getByLabelText('New password'), 'newpass123')
  await userEvent.type(screen.getByLabelText('Confirm new password'), 'newpass123')
  await userEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  expect(await screen.findByText('login notice: Password updated. Sign in with your new password.')).toBeInTheDocument()
  expect(body()).toEqual({ token: 'abc', newPassword: 'newpass123' })
})

it('expired token shows the backend message', async () => {
  fetchMock.mockResolvedValue(json(400, { success: false, message: 'Reset link is invalid or has expired', timestamp: '' }))
  renderAt('/reset-password?token=old')
  await userEvent.type(screen.getByLabelText('New password'), 'newpass123')
  await userEvent.type(screen.getByLabelText('Confirm new password'), 'newpass123')
  await userEvent.click(screen.getByRole('button', { name: 'Set new password' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Reset link is invalid or has expired')
})
