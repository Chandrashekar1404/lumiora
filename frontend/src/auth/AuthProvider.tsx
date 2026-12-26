import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, configureClient, refreshSession } from '../api/client'
import type { AuthResponse, CurrentUser } from '../api/types'
import { AuthContext, type AuthStatus } from './authContext'
import { tokens } from './tokens'

type State = { status: AuthStatus; user: CurrentUser | null; signedOutByUser: boolean }

const signedOut: State = { status: 'signedOut', user: null, signedOutByUser: false }

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<State>(() => (tokens.getRefresh() ? { ...signedOut, status: 'loading' } : signedOut))

  // Loaded data belongs to one user: drop it so the next person on this browser never sees it.
  const endSession = useCallback(
    (signedOutByUser: boolean) => {
      setState({ ...signedOut, signedOutByUser })
      queryClient.clear()
    },
    [queryClient],
  )

  useEffect(() => {
    configureClient({ onSessionExpired: () => endSession(false) })
  }, [endSession])

  // The access token is never stored, so a reload signs back in with the refresh token.
  // refreshSession() is single-flight, so StrictMode's double effect makes one call.
  useEffect(() => {
    if (!tokens.getRefresh()) return
    let active = true
    refreshSession()
      .then(res => active && setState({ status: 'signedIn', user: res.user, signedOutByUser: false }))
      .catch(() => active && setState(signedOut))
    return () => {
      active = false
    }
  }, [])

  const replaceSession = useCallback((res: AuthResponse) => {
    tokens.set(res.token, res.refreshToken)
    setState({ status: 'signedIn', user: res.user, signedOutByUser: false })
  }, [])

  // Not if the session ended while the request was running.
  const updateUser = useCallback((user: CurrentUser) => setState(prev => (prev.status === 'signedIn' ? { ...prev, user } : prev)), [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<AuthResponse>('/api/auth/login', { method: 'POST', auth: false, json: { email, password } })
    replaceSession(res)
    return res.user
  }, [replaceSession])

  const logout = useCallback(async () => {
    const refreshToken = tokens.getRefresh()
    try {
      if (refreshToken) await api('/api/auth/logout', { method: 'POST', json: { refreshToken } })
    } catch {
      // Signing out locally matters more than telling the server.
    } finally {
      tokens.clear()
      endSession(true)
    }
  }, [endSession])

  const value = useMemo(() => ({ ...state, login, logout, updateUser, replaceSession }), [state, login, logout, updateUser, replaceSession])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
