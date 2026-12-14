import { Navigate, Outlet, useLocation } from 'react-router'
import { Loader2 } from 'lucide-react'
import type { Role } from '../api/types'
import { useAuth } from './authContext'
import { NoAccessPage } from '../pages/NoAccessPage'

function FullPageLoader() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center gap-2 text-sm text-ink-muted">
      <Loader2 aria-hidden className="size-4 animate-spin" />
      Loading
    </div>
  )
}

/** Lets signed-in users through; sends everyone else to /login, remembering where they were going. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageLoader />
  if (status === 'signedOut') return <Navigate to="/login" state={{ from: location }} replace />
  return <Outlet />
}

export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useAuth()
  if (!user || !roles.includes(user.role)) return <NoAccessPage />
  return <Outlet />
}

/** For /login and friends: a signed-in user goes straight to their dashboard. */
export function RedirectIfSignedIn() {
  const { status, user } = useAuth()
  const from = (useLocation().state as { from?: { pathname: string; search?: string } } | null)?.from
  if (status === 'loading') return <FullPageLoader />
  // Honour where the user was heading: this redirect can render before the login page navigates.
  if (status === 'signedIn' && user) return <Navigate to={from ? `${from.pathname}${from.search ?? ''}` : '/'} replace />
  return <Outlet />
}
