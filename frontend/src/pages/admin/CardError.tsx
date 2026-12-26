import { Button } from '../../components/ui'

/** Shown in place of a card's content when its data failed to load. */
export function CardError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 py-2 text-sm text-ink-muted">
      <span>Couldn't load this.</span>
      <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>
    </div>
  )
}
