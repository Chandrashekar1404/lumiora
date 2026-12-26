import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { LookupOption, LookupResult } from '../components/Lookup'
import { MAX_OPTIONS, PAGE_SIZE, toOptions, type Options } from './query'
import type { PageResponse, Student, User } from './types'

/** Active trainers or counselors for a select. Admins and whoever leads them may read these lists. */
function useStaffOptions(staff: 'trainers' | 'counselors', enabled: boolean): Options {
  const { data, isError } = useQuery({
    queryKey: [staff, 'options'],
    queryFn: () => api<PageResponse<Pick<User, 'id' | 'fullName'>>>(`/api/${staff}?status=ACTIVE&size=${MAX_OPTIONS}`),
    enabled,
  })
  return toOptions(data, isError, u => ({ value: String(u.id), label: u.fullName }))
}

export const useTrainerOptions = (enabled = true) => useStaffOptions('trainers', enabled)
export const useCounselorOptions = (enabled = true) => useStaffOptions('counselors', enabled)

/** Active students by name, email or phone. Admins only. */
export async function findStudents(search: string, signal: AbortSignal): Promise<LookupResult<LookupOption>> {
  const query = new URLSearchParams({ status: 'ACTIVE', size: String(PAGE_SIZE) })
  if (search) query.set('search', search)
  const page = await api<PageResponse<Student>>(`/api/students?${query}`, { signal })
  return { options: page.content.map(s => ({ value: String(s.id), label: s.fullName, detail: s.email })), total: page.totalElements }
}

/** Users of any role and status, by name, email or phone. Admins see their own organization's. */
export async function findUsers(search: string, signal: AbortSignal): Promise<LookupResult<LookupOption>> {
  const query = new URLSearchParams({ size: String(PAGE_SIZE) })
  if (search) query.set('search', search)
  const page = await api<PageResponse<User>>(`/api/users?${query}`, { signal })
  return { options: page.content.map(u => ({ value: String(u.id), label: u.fullName, detail: u.email })), total: page.totalElements }
}

/** The name behind an id in the URL. '' means no id. */
export function useUserName(id: string): string {
  const { data, isError } = useQuery({ queryKey: ['users', 'one', id], queryFn: () => api<User>(`/api/users/${id}`), enabled: id !== '' })
  return data?.fullName ?? (isError ? 'Unknown person' : 'Loading…')
}
