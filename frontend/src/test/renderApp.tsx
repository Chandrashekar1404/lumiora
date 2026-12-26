// Test-only module: fast refresh does not apply.
/* oxlint-disable react/only-export-components */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import type { CurrentUser, Role } from '../api/types'
import { AuthContext, type AuthContextValue } from '../auth/authContext'
import { ToastProvider } from '../components/ui'
import { AppRoutes } from '../routes'

export function testUser(role: Role): CurrentUser {
  return {
    id: 1, email: 'x@lumiora.com', firstName: 'Ravi', lastName: 'Kumar', fullName: 'Ravi Kumar', phone: null,
    role, status: 'ACTIVE', organizationId: 1, organizationName: 'Demo Institute', lastLoginAt: null,
  }
}

export function fakeAuth(partial: Partial<AuthContextValue> = {}): AuthContextValue {
  return { status: 'signedOut', user: null, signedOutByUser: false, login: vi.fn(), logout: vi.fn(), updateUser: vi.fn(), replaceSession: vi.fn(), ...partial }
}

export const signedIn = (role: Role) => fakeAuth({ status: 'signedIn', user: testUser(role) })

export function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function Where() {
  const { pathname, search } = useLocation()
  return <p data-testid="where" data-search={search}>{pathname}</p>
}

/** Renders `ui` (default: the whole app's routes) at `path` with a fake auth context and a fresh query client. */
export function renderAt(path: string, auth: AuthContextValue, ui: ReactNode = <AppRoutes />) {
  return render(
    <QueryClientProvider client={testQueryClient()}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[path]}>
          <ToastProvider>{ui}</ToastProvider>
          <Where />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}
