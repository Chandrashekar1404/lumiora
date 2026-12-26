import { useSearchParams } from 'react-router'

/** `page` in the URL counts from 1. Anything that is not a sensible page number means the first page. */
function readPage(raw: string | null): number {
  return raw && /^[1-9]\d{0,5}$/.test(raw) ? Number(raw) - 1 : 0
}

/** A list's filters and page, kept in the URL so reload, back and shared links work. `page` here starts at 0. */
export function useListParams<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams()
  const values = Object.fromEntries(keys.map(k => [k, params.get(k) ?? ''])) as Record<K, string>

  return {
    values,
    page: readPage(params.get('page')),
    set(key: K, value: string) {
      setParams(prev => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        next.delete('page')
        return next
      }, { replace: true })
    },
    setPage(page: number, options?: { replace?: boolean }) {
      setParams(prev => {
        const next = new URLSearchParams(prev)
        if (page > 0) next.set('page', String(page + 1))
        else next.delete('page')
        return next
      }, options)
    },
    clear() {
      setParams({}, { replace: true })
    },
  }
}
