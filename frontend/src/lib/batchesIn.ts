import type { SelectOption } from '../components/ui'

/** The batches that appear in a list, by name, as choices for its filter. */
export function batchesIn(rows: { batchId: number; batchName: string }[]): SelectOption[] {
  const names = new Map(rows.map(r => [String(r.batchId), r.batchName]))
  return [...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label))
}
