import { act, fireEvent, renderHook } from '@testing-library/react'
import { ok, stubApi } from '../test/api'
import { useActivityPing } from './useActivityPing'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const minute = () => act(() => vi.advanceTimersByTimeAsync(60_000))

it.each([
  ['a click', () => fireEvent.pointerDown(document.body)],
  ['typing', () => fireEvent.keyDown(document.body)],
  ['the mouse wheel', () => fireEvent.wheel(document.body)],
  ['a touch', () => fireEvent.touchMove(document.body)],
])('reports a minute with %s once', async (_what, use) => {
  const calls = stubApi({ 'POST /api/activity/ping': ok(null) })
  renderHook(() => useActivityPing(true))
  use()
  use()
  await minute()
  expect(calls).toEqual(['/api/activity/ping'])
  await minute()
  expect(calls).toHaveLength(1)
})

it('says nothing about an idle minute', async () => {
  const calls = stubApi({})
  renderHook(() => useActivityPing(true))
  await minute()
  expect(calls).toEqual([])
})

it('says nothing about a hidden tab', async () => {
  const calls = stubApi({})
  renderHook(() => useActivityPing(true))
  fireEvent.keyDown(document.body)
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await minute()
  expect(calls).toEqual([])
})

it('stops when the person leaves, and never starts for others', async () => {
  const calls = stubApi({})
  const { unmount } = renderHook(() => useActivityPing(true))
  fireEvent.keyDown(document.body)
  unmount()
  renderHook(() => useActivityPing(false))
  fireEvent.keyDown(document.body)
  await minute()
  expect(calls).toEqual([])
})

it('drops a report that fails and goes on with the next', async () => {
  const calls = stubApi({})
  renderHook(() => useActivityPing(true))
  for (let i = 0; i < 2; i++) {
    fireEvent.keyDown(document.body)
    await minute()
  }
  expect(calls).toEqual(['/api/activity/ping', '/api/activity/ping'])
})
