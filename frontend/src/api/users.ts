import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { PageResponse, User } from './types'

export const USERS_PAGE_SIZE = 20

/** Empty values mean "any". `page` starts at 0. */
export type UserFilters = { role: string; status: string; search: string; organizationId: string; page: number }

/** One page of the users the caller may see. The previous page stays visible while the next one loads. */
export function useUsers({ page, ...filters }: UserFilters) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value))
  query.set('page', String(page))
  query.set('size', String(USERS_PAGE_SIZE))
  return useQuery({
    queryKey: ['users', query.toString()],
    queryFn: ({ signal }) => api<PageResponse<User>>(`/api/users?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}
