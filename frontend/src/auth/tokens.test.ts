import { REFRESH_KEY, tokens } from './tokens'

beforeEach(() => {
  localStorage.clear()
  tokens.clear()
})

it('keeps the access token in memory and the refresh token in localStorage', () => {
  tokens.set('access-1', 'refresh-1')
  expect(tokens.getAccess()).toBe('access-1')
  expect(tokens.getRefresh()).toBe('refresh-1')
  expect(localStorage.getItem(REFRESH_KEY)).toBe('refresh-1')
  expect(Object.keys(localStorage)).toEqual([REFRESH_KEY])
})

it('clear empties both', () => {
  tokens.set('a', 'r')
  tokens.clear()
  expect(tokens.getAccess()).toBeNull()
  expect(tokens.getRefresh()).toBeNull()
  expect(localStorage.getItem(REFRESH_KEY)).toBeNull()
})

it('after a reload only the refresh token survives', async () => {
  tokens.set('a', 'r')
  vi.resetModules()
  const fresh = await import('./tokens')
  expect(fresh.tokens.getAccess()).toBeNull()
  expect(fresh.tokens.getRefresh()).toBe('r')
})
