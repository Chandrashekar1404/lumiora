import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'
import { useListParams } from './useListParams'

const KEYS = ['role', 'search'] as const

function hookAt(path: string) {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  return renderHook(() => ({ params: useListParams(KEYS), url: useLocation().search }), { wrapper }).result
}

it('reads filters and page from the URL', () => {
  expect(hookAt('/users?role=TRAINER&page=3').current.params).toMatchObject({
    values: { role: 'TRAINER', search: '' }, page: 2,
  })
})

it('changing a filter goes back to the first page and drops empty values', () => {
  const result = hookAt('/users?role=TRAINER&page=3')
  act(() => result.current.params.set('search', 'asha'))
  expect(result.current.url).toBe('?role=TRAINER&search=asha')
  act(() => result.current.params.set('role', ''))
  expect(result.current.url).toBe('?search=asha')
})

it('moves between pages, keeping filters, and clears everything', () => {
  const result = hookAt('/users?role=TRAINER')
  act(() => result.current.params.setPage(1))
  expect(result.current.url).toBe('?role=TRAINER&page=2')
  act(() => result.current.params.setPage(0))
  expect(result.current.url).toBe('?role=TRAINER')
  act(() => result.current.params.clear())
  expect(result.current.url).toBe('')
})

it.each(['abc', '-2', '0', '1.5', '99999999999'])('treats page=%s as the first page', page => {
  expect(hookAt(`/users?page=${page}`).current.params.page).toBe(0)
})
