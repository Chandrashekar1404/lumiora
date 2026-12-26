import { act, renderHook } from '@testing-library/react'
import { ApiError } from '../api/client'
import { useSubmit } from './useSubmit'

it('sends one request for two calls in the same tick', async () => {
  const action = vi.fn(async () => {})
  const onDone = vi.fn()
  const { result } = renderHook(() => useSubmit(action, onDone))
  await act(async () => { await Promise.all([result.current.submit(), result.current.submit()]) })
  expect(action).toHaveBeenCalledTimes(1)
  expect(onDone).toHaveBeenCalledTimes(1)
  expect(result.current.busy).toBe(false)
})

it('puts field errors under fields, a conflict on the form, and clears both on the next submit', async () => {
  const action = vi.fn<() => Promise<void>>()
    .mockRejectedValueOnce(new ApiError(400, 'Validation failed', { phone: 'Phone must be 7-15 digits' }))
    .mockRejectedValueOnce(new ApiError(409, 'A user with this email already exists'))
    .mockResolvedValueOnce()
  const onDone = vi.fn()
  const { result } = renderHook(() => useSubmit(action, onDone))

  await act(() => result.current.submit())
  expect(result.current).toMatchObject({ fieldErrors: { phone: 'Phone must be 7-15 digits' }, formError: null })
  await act(() => result.current.submit())
  expect(result.current).toMatchObject({ fieldErrors: {}, formError: 'A user with this email already exists' })
  expect(onDone).not.toHaveBeenCalled()
  await act(() => result.current.submit())
  expect(result.current).toMatchObject({ fieldErrors: {}, formError: null })
  expect(onDone).toHaveBeenCalledTimes(1)
})
