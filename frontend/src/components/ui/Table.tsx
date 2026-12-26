import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { EmptyState } from './EmptyState'

export type Column<T> = {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  align?: 'left' | 'right'
  /** Record numbers (receipts, certificates, codes) in JetBrains Mono. */
  mono?: boolean
  /** Fixed width in px, padding included. Columns without one share what is left. */
  width?: number
  /** Set on the column the rows are sorted by. */
  sort?: 'ascending' | 'descending'
}

export type TableProps<T> = {
  columns: Column<T>[]
  rows: T[]
  getRowKey: (row: T) => string | number
  empty?: ReactNode
  loading?: boolean
  /** Width (px) below which the table scrolls sideways instead of squeezing. */
  minWidth?: number
}

const SKELETON_ROWS = 3

export function Table<T>({ columns, rows, getRowKey, empty, loading = false, minWidth = 640 }: TableProps<T>) {
  const showEmpty = !loading && rows.length === 0

  return (
    <div className="overflow-x-auto">
      <table style={{ minWidth }} className="w-full table-fixed border-collapse text-sm">
        <thead>
          <tr className="border-b border-line">
            {columns.map(col => (
              <th
                key={col.key}
                scope="col"
                aria-sort={col.sort}
                style={{ width: col.width }}
                className={cn(
                  'px-3 py-2.5 text-xs font-medium text-ink-muted',
                  col.align === 'right' ? 'text-right' : 'text-left',
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <tr key={i} className="border-b border-line last:border-0">
                  {columns.map(col => (
                    <td key={col.key} className="px-3 py-3">
                      <div className="h-4 animate-pulse rounded bg-canvas" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map(row => (
                <tr
                  key={getRowKey(row)}
                  className="border-b border-line transition-colors duration-150 ease-out-soft last:border-0 hover:bg-canvas"
                >
                  {columns.map(col => {
                    const content = col.render(row)
                    const text = typeof content === 'string' || typeof content === 'number' ? String(content) : undefined
                    return (
                      <td key={col.key} className={cn('px-3 py-3 text-ink', col.align === 'right' && 'text-right')}>
                        <div className={cn('truncate', col.mono && 'font-mono text-[13px]')} title={text}>
                          {content}
                        </div>
                      </td>
                    )
                  })}
                </tr>
              ))}
        </tbody>
      </table>
      {showEmpty && (empty ?? <EmptyState title="Nothing here yet" />)}
    </div>
  )
}
