import type { LucideIcon } from 'lucide-react'

/** A small button in a table row. `label` names the row too, e.g. "Edit Asha Reddy". */
export function IconButton({ label, icon: Icon, onClick }: { label: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-canvas hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset"
    >
      <Icon aria-hidden className="size-4" />
    </button>
  )
}
