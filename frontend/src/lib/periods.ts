import { localIsoDate } from './format'

export const periodOptions = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'this-year', label: 'This year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom dates' },
]

export type Period = 'this-month' | 'last-month' | 'this-year' | 'all' | 'custom'
/** First and last day, 'YYYY-MM-DD'. A missing one means that side is open. */
export type DateRange = { from?: string; to?: string }

/** From the first of the month up to today. */
export function monthToDate(today: Date): { from: string; to: string } {
  return { from: localIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: localIsoDate(today) }
}

export function periodRange(period: Period, today: Date, custom: { from: string; to: string } = { from: '', to: '' }): DateRange {
  const year = today.getFullYear()
  const month = today.getMonth()
  switch (period) {
    case 'this-month':
      return monthToDate(today)
    case 'last-month':
      // Day 0 is the last day of the month before.
      return { from: localIsoDate(new Date(year, month - 1, 1)), to: localIsoDate(new Date(year, month, 0)) }
    case 'this-year':
      return { from: localIsoDate(new Date(year, 0, 1)), to: localIsoDate(today) }
    case 'all':
      return {}
    case 'custom':
      return { ...(custom.from && { from: custom.from }), ...(custom.to && { to: custom.to }) }
  }
}
