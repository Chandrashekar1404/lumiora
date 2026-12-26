import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { MAX_OPTIONS, toOptions, type Options } from './query'
import type { PageResponse, Role, User } from './types'

/** Active users of one role for a select. Admins only: the backend refuses everyone else. */
function useUserOptions(role: Role, enabled: boolean): Options {
  const { data, isError } = useQuery({
    queryKey: ['users', 'options', role],
    queryFn: () => api<PageResponse<User>>(`/api/users?role=${role}&status=ACTIVE&size=${MAX_OPTIONS}`),
    enabled,
  })
  return toOptions(data, isError, u => ({ value: String(u.id), label: u.fullName }))
}

export const useTrainerOptions = (enabled = true) => useUserOptions('TRAINER', enabled)
export const useCounselorOptions = (enabled = true) => useUserOptions('COUNSELOR', enabled)
