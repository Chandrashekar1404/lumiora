export const REFRESH_KEY = 'lumiora.refreshToken'

// The access token never touches storage: a reload drops it and the
// session is restored from the refresh token instead.
let access: string | null = null

export const tokens = {
  getAccess: (): string | null => access,
  getRefresh: (): string | null => localStorage.getItem(REFRESH_KEY),
  set(accessToken: string, refreshToken: string): void {
    access = accessToken
    localStorage.setItem(REFRESH_KEY, refreshToken)
  },
  clear(): void {
    access = null
    localStorage.removeItem(REFRESH_KEY)
  },
}
