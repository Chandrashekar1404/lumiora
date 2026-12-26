import { createContext, useContext } from 'react'
import type { CurrentUser } from '../api/types'

export type AuthStatus = 'loading' | 'signedIn' | 'signedOut'

export type AuthContextValue = {
  status: AuthStatus
  user: CurrentUser | null
  /** True after the user chose to sign out, as opposed to a session that expired or never began. */
  signedOutByUser: boolean
  login: (email: string, password: string) => Promise<CurrentUser>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
