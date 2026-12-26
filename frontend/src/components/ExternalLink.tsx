import type { ReactNode } from 'react'
import { isWebLink } from '../lib/link'

/** A link someone typed in. Anything but a web link is shown as text, because the backend does not check them all. */
export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  if (!isWebLink(href)) return <span className="wrap-anywhere text-ink-muted">{href}</span>
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none">
      {children}{' '}
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  )
}
