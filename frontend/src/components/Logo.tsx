/** Flat logo mark: an ember square with the initial, then the wordmark. */
export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className="flex size-8 items-center justify-center rounded-md bg-accent text-sm font-semibold text-white">L</span>
      <span className="text-lg font-medium text-ink">Lumiora</span>
    </div>
  )
}
