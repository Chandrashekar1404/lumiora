import { Link } from 'react-router'
import { cn } from '../../lib/cn'

export type TabsProps = { label: string; items: { to: string; label: string; current: boolean }[] }

/** Links between sibling pages or views of one menu entry. */
export function Tabs({ label, items }: TabsProps) {
  return (
    <nav aria-label={label} className="flex gap-6 overflow-x-auto border-b border-line">
      {items.map(item => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={item.current ? 'page' : undefined}
          className={cn(
            '-mb-px border-b-2 px-0.5 pb-2.5 text-sm whitespace-nowrap focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset',
            item.current ? 'border-accent font-medium text-ink' : 'border-transparent text-ink-muted hover:text-ink',
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}
