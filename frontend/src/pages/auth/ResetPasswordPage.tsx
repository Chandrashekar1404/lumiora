import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button, Input } from '../../components/ui'
import { api, ApiError } from '../../api/client'
import { isValidPassword, PASSWORD_RULE } from '../../lib/password'
import { AuthLayout } from './AuthLayout'

export function ResetPasswordPage() {
  const token = useSearchParams()[0].get('token')
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!token) {
    return (
      <AuthLayout>
        <h1 className="text-2xl text-ink">This reset link is not valid</h1>
        <p className="mt-1 text-sm text-ink-muted">The link is incomplete. Request a new one and use the latest email.</p>
        <p className="mt-6 text-sm">
          <Link to="/forgot-password" className="font-medium text-accent hover:underline">Request a new link</Link>
        </p>
      </AuthLayout>
    )
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = {
      password: isValidPassword(password) ? undefined : PASSWORD_RULE,
      confirm: confirm === password ? undefined : "Passwords don't match",
    }
    setErrors(next)
    setFormError(null)
    if (next.password || next.confirm) return

    setSubmitting(true)
    try {
      await api('/api/auth/reset-password', { method: 'POST', auth: false, json: { token, newPassword: password } })
      navigate('/login', { replace: true, state: { notice: 'Password updated. Sign in with your new password.' } })
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl text-ink">Set a new password</h1>
      <p className="mt-1 text-sm text-ink-muted">You'll be signed out on other devices.</p>
      <form noValidate onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          hint={PASSWORD_RULE}
          error={errors.password}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={e => setConfirm(e.target.value)}
          error={errors.confirm}
        />
        {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
        <Button type="submit" loading={submitting} className="w-full">Set new password</Button>
      </form>
      <p className="mt-6 text-sm">
        <Link to="/login" className="font-medium text-accent hover:underline">Back to sign in</Link>
      </p>
    </AuthLayout>
  )
}
