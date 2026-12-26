import type { UseQueryResult } from '@tanstack/react-query'
import { CardError } from './dashboard/CardError'
import { Button, EmptyState, Table, type Column } from './ui'

type LoadedListProps<T> = {
  query: UseQueryResult<unknown>
  /** What is left of the loaded list after filtering. */
  rows: T[]
  columns: Column<T>[]
  getRowKey: (row: T) => string | number
  minWidth: number
  /** What the rows are, as in "No classes yet". */
  plural: string
  /** Said instead of "No … yet". */
  emptyTitle?: string
  filtered?: boolean
  onClearFilters?: () => void
}

/** A table for lists the backend sends whole, with loading, failed, empty and "no match" states. `PagedList` is its paged sibling. */
export function LoadedList<T>({ query, rows, columns, getRowKey, minWidth, plural, emptyTitle, filtered, onClearFilters }: LoadedListProps<T>) {
  if (query.isError) return <CardError onRetry={() => void query.refetch()} />
  return (
    <Table
      columns={columns}
      rows={rows}
      getRowKey={getRowKey}
      loading={query.isPending}
      minWidth={minWidth}
      empty={
        filtered ? (
          <EmptyState title={`No ${plural} match these filters`} action={<Button size="sm" variant="secondary" onClick={onClearFilters}>Clear filters</Button>} />
        ) : (
          <EmptyState title={emptyTitle ?? `No ${plural} yet`} />
        )
      }
    />
  )
}
