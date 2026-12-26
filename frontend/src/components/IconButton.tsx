import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

const look =
  'inline-flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-canvas hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset'

/** A small button in a table row. `label` names the row too, e.g. "Edit Asha Reddy". */
export function IconButton({ label, icon: Icon, onClick }: { label: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={look}>
      <Icon aria-hidden className="size-4" />
    </button>
  )
}

/** The same look for going to another page. */
export function IconLink({ label, icon: Icon, to }: { label: string; icon: LucideIcon; to: string }) {
  return (
    <Link to={to} aria-label={label} title={label} className={look}>
      <Icon aria-hidden className="size-4" />
    </Link>
  )
}
