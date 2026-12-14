import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { Eye, EyeOff } from 'lucide-react'
import { Button, Input } from '../../components/ui'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { AuthLayout } from './AuthLayout'

type LocationState = { from?: { pathname: string; search?: string }; notice?: string } | null

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const state = useLocation().state as LocationState

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = {
      email: email.trim() ? undefined : 'Enter your email',
      password: password ? undefined : 'Enter your password',
    }
    setFieldErrors(errors)
    setFormError(null)
    if (errors.email || errors.password) return

    setSubmitting(true)
    try {
      const user = await login(email.trim(), password)
      const from = state?.from ? `${state.from.pathname}${state.from.search ?? ''}` : roleHome(user.role)
      navigate(from, { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setFieldErrors({ email: err.errors.email, password: err.errors.password })
      }
      setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl text-ink">Sign in to Lumiora</h1>
      <p className="mt-1 text-sm text-ink-muted">Use the email your institute registered for you.</p>

      {state?.notice && (
        <p role="status" className="mt-6 rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink">
          {state.notice}
        </p>
      )}

      <form noValidate onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        <Input
          label="Email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={e => setEmail(e.target.value)}
          error={fieldErrors.email}
        />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          error={fieldErrors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="flex size-8 items-center justify-center rounded text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          }
        />

        <div className="-mt-1 flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-accent hover:underline">
            Forgot password?
          </Link>
        </div>

        {formError && (
          <p role="alert" className="text-sm text-danger">
            {formError}
          </p>
        )}

        <Button type="submit" loading={submitting} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  )
}
