import { useState } from 'react'
import type { PerformanceRange } from '../../api/performance'
import { knownDate, knownValue } from '../../lib/activeFilter'
import { parseIsoDate } from '../../lib/format'
import { periodOptions, periodRange, type Period } from '../../lib/periods'

/** The backend measures at most this many days, so there is no "All time". */
const MOST_DAYS = 366
export const performancePeriods = periodOptions.filter(o => o.value !== 'all')

function problemWith({ from, to }: PerformanceRange): string | undefined {
  if (to < from) return 'The end is before the start'
  // Rounded, because a day is not always 24 hours long.
  const days = Math.round((parseIsoDate(to).getTime() - parseIsoDate(from).getTime()) / 86_400_000) + 1
  return days > MOST_DAYS ? `Choose at most ${MOST_DAYS} days` : undefined
}

/** The period the URL asks for; `range` is missing until both custom dates make sense. */
export function usePerformancePeriod(values: { period: string; from: string; to: string }) {
  const [today] = useState(() => new Date())
  const period = (knownValue(values.period, performancePeriods) || 'this-month') as Period
  const custom = { from: knownDate(values.from), to: knownDate(values.to) }
  const { from, to } = periodRange(period, today, custom)
  if (!from || !to) return { period, custom }
  const error = problemWith({ from, to })
  return error ? { period, custom, error } : { period, custom, range: { from, to } }
}
