import type { PageResponse } from './types'

export const PAGE_SIZE = 20

/** The most rows the backend returns at once; enough for the choices in a select. */
export const MAX_OPTIONS = 100

/** The query string of a paged list. Empty filters mean "any" and are left out; `page` starts at 0. */
export function listQuery({ page, ...filters }: { page: number } & Record<string, string | number>): string {
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== '').map(([key, value]) => [key, String(value)]),
  )
  query.set('page', String(page))
  query.set('size', String(PAGE_SIZE))
  return query.toString()
}

export const LIST_FAILED = "Couldn't load the list. Close this and try again."

export type Options = { options: { value: string; label: string }[]; hint?: string }

/** Choices for a select from the first page of a list, and a hint when something is missing from them. */
export function toOptions<T>(page: PageResponse<T> | undefined, isError: boolean, option: (item: T) => Options['options'][number]): Options {
  if (isError) return { options: [], hint: LIST_FAILED }
  const missing = page && page.totalElements > MAX_OPTIONS
  return {
    options: (page?.content ?? []).map(option),
    hint: missing ? `Showing the first ${MAX_OPTIONS}. Ask for more if yours is missing.` : undefined,
  }
}

/** Adds the record's current value when it is not among the choices any more, e.g. a trainer who was deactivated. */
export function withCurrent(options: Options['options'], id: number | null | undefined, label: string | null | undefined): Options['options'] {
  if (!id || options.some(o => o.value === String(id))) return options
  return [{ value: String(id), label: label ?? `#${id}` }, ...options]
}
