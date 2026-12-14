import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, configureClient, refreshSession } from '../api/client'
import type { AuthResponse, CurrentUser } from '../api/types'
import { AuthContext, type AuthStatus } from './authContext'
import { tokens } from './tokens'

type State = { status: AuthStatus; user: CurrentUser | null }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(() =>
    tokens.getRefresh() ? { status: 'loading', user: null } : { status: 'signedOut', user: null },
  )

  useEffect(() => {
    configureClient({ onSessionExpired: () => setState({ status: 'signedOut', user: null }) })
  }, [])

  // The access token is never stored, so a reload signs back in with the refresh token.
  // refreshSession() is single-flight, so StrictMode's double effect makes one call.
  useEffect(() => {
    if (!tokens.getRefresh()) return
    let active = true
    refreshSession()
      .then(res => active && setState({ status: 'signedIn', user: res.user }))
      .catch(() => active && setState({ status: 'signedOut', user: null }))
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<AuthResponse>('/api/auth/login', { method: 'POST', auth: false, json: { email, password } })
    tokens.set(res.token, res.refreshToken)
    setState({ status: 'signedIn', user: res.user })
    return res.user
  }, [])

  const logout = useCallback(async () => {
    const refreshToken = tokens.getRefresh()
    try {
      if (refreshToken) await api('/api/auth/logout', { method: 'POST', json: { refreshToken } })
    } catch {
      // Signing out locally matters more than telling the server.
    } finally {
      tokens.clear()
      setState({ status: 'signedOut', user: null })
    }
  }, [])

  const value = useMemo(() => ({ ...state, login, logout }), [state, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
