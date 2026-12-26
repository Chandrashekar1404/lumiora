import { Link } from 'react-router'

/** The small accent link in a card ("Open", "View all"). `label` says more when the text alone is not clear. */
export function CardLink({ to, label, children }: { to: string; label?: string; children: string }) {
  return (
    <Link to={to} aria-label={label} className="text-sm font-medium text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
      {children}
    </Link>
  )
}
