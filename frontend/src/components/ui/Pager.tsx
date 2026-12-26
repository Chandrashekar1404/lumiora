import { Button } from './Button'

export type PagerProps = {
  /** Starts at 0, as in the backend's replies. */
  page: number
  size: number
  totalPages: number
  totalElements: number
  onPage: (page: number) => void
}

export function Pager({ page, size, totalPages, totalElements, onPage }: PagerProps) {
  if (totalElements === 0) return null
  const first = page * size + 1
  const last = Math.min(first + size - 1, totalElements)
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-ink-muted">
      <span>{`${first}-${last} of ${totalElements}`}</span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 0} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button size="sm" variant="secondary" disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </nav>
  )
}
