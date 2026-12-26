import type { ReactNode } from 'react'

/** The rows of a list card. */
export function RowList({ children }: { children: ReactNode }) {
  return <ul className="-my-1 divide-y divide-line">{children}</ul>
}

/** Title over detail, with an optional badge, date or amount on the right. */
export function ListRow({ title, detail, children }: { title: string; detail?: string; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-ink" title={title}>{title}</p>
        {detail && <p className="truncate text-xs text-ink-muted" title={detail}>{detail}</p>}
      </div>
      {children && <div className="shrink-0 text-sm tabular-nums text-ink">{children}</div>}
    </li>
  )
}
