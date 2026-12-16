import { Link } from 'react-router'

/** The small accent link in a card header ("Open", "View all"). */
export function CardLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="text-sm font-medium text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
      {children}
    </Link>
  )
}
