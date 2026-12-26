import type { ReactNode } from 'react'
import { Card } from '../ui'
import { CardError } from './CardError'
import { CardLink } from './CardLink'

/** The parts of a TanStack query a card needs to show loading and failure. */
export type CardQuery = { isPending: boolean; isError: boolean; refetch: () => unknown }

type DashboardCardProps = {
  title: string
  subtitle?: string
  link?: { to: string; label: string }
  /** Buttons in the corner, instead of a link. */
  actions?: ReactNode
  query: CardQuery
  children: ReactNode
}

/** A card that loads and fails on its own, so one broken endpoint never hides the rest of the page. */
export function DashboardCard({ title, subtitle, link, actions, query, children }: DashboardCardProps) {
  return (
    <Card title={title} subtitle={subtitle} actions={link ? <CardLink to={link.to}>{link.label}</CardLink> : actions}>
      {query.isError && <CardError onRetry={() => void query.refetch()} />}
      {query.isPending && <div aria-hidden className="h-[212px] animate-pulse rounded-md bg-canvas" />}
      {children}
    </Card>
  )
}
