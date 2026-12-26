import type { UseQueryResult } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { PageResponse } from '../api/types'
import { cn } from '../lib/cn'
import { CardError } from './dashboard/CardError'
import { Button, EmptyState, Pager, Table, type Column } from './ui'

type PagedListProps<T> = {
  query: UseQueryResult<PageResponse<T>>
  columns: Column<T>[]
  getRowKey: (row: T) => string | number
  minWidth: number
  /** The page asked for, starting at 0. */
  page: number
  setPage: (page: number, options?: { replace?: boolean }) => void
  /** What the rows are, as in "No users yet". */
  plural: string
  /** Said instead of "No … yet" when an empty list is good news. */
  emptyTitle?: string
  filtered: boolean
  onClearFilters: () => void
}

/** A paged table with its loading, failed, empty and "no match" states. */
export function PagedList<T>({ query, columns, getRowKey, minWidth, page, setPage, plural, emptyTitle, filtered, onClearFilters }: PagedListProps<T>) {
  const { data } = query

  // The last row of the last page is gone, e.g. deactivated while filtering by Active.
  const lastPage = data && !query.isPlaceholderData && data.content.length === 0 && page > 0 ? Math.max(data.totalPages - 1, 0) : null
  useEffect(() => {
    if (lastPage !== null && lastPage < page) setPage(lastPage, { replace: true })
  })

  if (query.isError) return <CardError onRetry={() => void query.refetch()} />
  return (
    <div aria-busy={query.isFetching} className={cn(query.isPlaceholderData && 'opacity-60')}>
      <Table
        columns={columns}
        rows={data?.content ?? []}
        getRowKey={getRowKey}
        loading={query.isPending || lastPage !== null}
        minWidth={minWidth}
        empty={
          filtered ? (
            <EmptyState title={`No ${plural} match these filters`} action={<Button size="sm" variant="secondary" onClick={onClearFilters}>Clear filters</Button>} />
          ) : (
            <EmptyState title={emptyTitle ?? `No ${plural} yet`} />
          )
        }
      />
      {data && data.content.length > 0 && (
        <Pager page={data.page} size={data.size} totalPages={data.totalPages} totalElements={data.totalElements} onPage={setPage} />
      )}
    </div>
  )
}
