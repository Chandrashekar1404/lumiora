import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import { listQuery, MAX_OPTIONS, toOptions, type Options } from './query'
import type { Course, PageResponse } from './types'

/** One page of courses. `active` is 'true', 'false' or '' for both; only admins ever get inactive ones. */
export function useCourses(filters: { search: string; active: string; page: number }) {
  const query = listQuery(filters)
  return useQuery({
    queryKey: ['courses', query],
    queryFn: ({ signal }) => api<PageResponse<Course>>(`/api/courses?${query}`, { signal }),
    placeholderData: keepPreviousData,
  })
}

/** Active courses for a select. */
export function useCourseOptions(enabled = true): Options {
  const { data, isError } = useQuery({
    queryKey: ['courses', 'options'],
    queryFn: () => api<PageResponse<Course>>(`/api/courses?active=true&size=${MAX_OPTIONS}`),
    enabled,
  })
  return toOptions(data, isError, c => ({ value: String(c.id), label: c.name }))
}

export function useCourse(id: number | null) {
  return useQuery({ queryKey: ['courses', id], queryFn: () => api<Course>(`/api/courses/${id}`), enabled: id !== null })
}

export function createCourse(body: Schemas['CourseCreateRequest']): Promise<Course> {
  return api('/api/courses', { method: 'POST', json: body })
}

/** Fields left out stay as they are; '' clears an optional one. */
export function updateCourse(id: number, body: Schemas['CourseUpdateRequest']): Promise<Course> {
  return api(`/api/courses/${id}`, { method: 'PUT', json: body })
}

export function setCourseActive(id: number, active: boolean): Promise<void> {
  return active ? api(`/api/courses/${id}/activate`, { method: 'PUT' }) : api(`/api/courses/${id}`, { method: 'DELETE' })
}
