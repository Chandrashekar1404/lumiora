import { Link } from 'react-router'

/** A key figure that opens the list behind it. */
export function TileLink({ to, children }: { to: string; children: number }) {
  return (
    <Link to={to} className="rounded-sm hover:text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none focus-visible:ring-inset">
      {children}
    </Link>
  )
}
