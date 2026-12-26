/** The fields of `after` that differ from `before`: what an edit sends, since the backend leaves out-of-request fields alone. */
export function changedFields<T extends Record<string, string>>(before: T, after: T): Partial<T> {
  return Object.fromEntries(Object.entries(after).filter(([key, value]) => value !== before[key])) as Partial<T>
}
