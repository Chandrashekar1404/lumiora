/** Whether any of the texts contains what was searched for, as the backend's own searches do. An empty search matches everything. */
export function matches(search: string, ...texts: (string | null)[]): boolean {
  const wanted = search.trim().toLowerCase()
  return texts.some(text => (text ?? '').toLowerCase().includes(wanted))
}
