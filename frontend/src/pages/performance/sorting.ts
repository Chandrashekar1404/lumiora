/** One figure of a performance table. Null means there was nothing to measure. */
export type Measure<T> = { key: string; label: string; width: number; value: (row: T) => number | null; format?: (value: number) => string }

export type Sort = { key: string; descending: boolean }

/** 'received' is lowest first, '-received' highest first. */
export function readSort(raw: string, measures: { key: string }[]): Sort | null {
  const descending = raw.startsWith('-')
  const key = descending ? raw.slice(1) : raw
  return measures.some(m => m.key === key) ? { key, descending } : null
}

/** Each click on a heading: highest first, lowest first, then by name again. */
export function nextSort(current: Sort | null, key: string): string {
  if (current?.key !== key) return `-${key}`
  return current.descending ? key : ''
}

/** Rows without a value come last either way. */
export function sortRows<T>(rows: T[], sort: Sort | null, measures: Measure<T>[]): T[] {
  const measure = measures.find(m => m.key === sort?.key)
  if (!sort || !measure) return rows
  return [...rows].sort((a, b) => {
    const [x, y] = [measure.value(a), measure.value(b)]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    return sort.descending ? y - x : x - y
  })
}
