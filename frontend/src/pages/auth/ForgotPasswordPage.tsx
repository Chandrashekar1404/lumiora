import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button, Input } from '../../components/ui'
import { api, ApiError } from '../../api/client'
import { AuthLayout } from './AuthLayout'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState<string>()
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    if (!email.trim()) return setFieldError('Enter your email')
    setFieldError(undefined)
    setSubmitting(true)
    try {
      await api('/api/auth/forgot-password', { method: 'POST', auth: false, json: { email: email.trim() } })
      setSent(true)
    } catch (err) {
      if (err instanceof ApiError && err.errors?.email) setFieldError(err.errors.email)
      else setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl text-ink">Reset your password</h1>
      <p className="mt-1 text-sm text-ink-muted">We'll email you a link to set a new one.</p>

      {sent ? (
        <p role="status" className="mt-6 rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
          If an account exists for that email, we've sent a reset link.
        </p>
      ) : (
        <form noValidate onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
          <Input label="Email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} error={fieldError} />
          {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
          <Button type="submit" loading={submitting} className="w-full">Send reset link</Button>
        </form>
      )}

      <p className="mt-6 text-sm">
        <Link to="/login" className="font-medium text-accent hover:underline">Back to sign in</Link>
      </p>
    </AuthLayout>
  )
}
