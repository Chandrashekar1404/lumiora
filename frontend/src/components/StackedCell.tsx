/** Two lines in one table cell: the main text and a smaller one under it. Each is cut off on its own, with the full text on hover. */
export function StackedCell({ main, sub }: { main: string; sub: string }) {
  return (
    <>
      <div className="truncate" title={main}>{main}</div>
      <div className="truncate text-xs text-ink-muted" title={sub}>{sub}</div>
    </>
  )
}
