import type { UseQueryResult } from '@tanstack/react-query'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import type { PerformanceRange } from '../../api/performance'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { PeriodFields } from '../../components/PeriodFields'
import { Card, Tabs, type Column } from '../../components/ui'
import { shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { nextSort, readSort, sortRows, type Measure } from './sorting'
import { performancePeriods, usePerformancePeriod } from './usePerformancePeriod'

const PARAMS = ['period', 'from', 'to', 'sort'] as const
const PERIOD_PARAMS = ['period', 'from', 'to'] as const

type PerformancePageProps<T> = {
  /** Who the page is about; also picks the admin's tab. */
  people: 'counselors' | 'trainers'
  usePeople: (range: PerformanceRange, enabled: boolean) => UseQueryResult<T[]>
  getRowKey: (row: T) => number
  renderName: (row: T, range: PerformanceRange) => ReactNode
  measures: Measure<T>[]
  minWidth: number
  /** How to read the figures. */
  notes: string
}

function SortButton({ label, direction, onClick }: { label: string; direction?: 'ascending' | 'descending'; onClick: () => void }) {
  const Arrow = direction === 'ascending' ? ArrowUp : ArrowDown
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-sm hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
    >
      {label}
      {direction && <Arrow aria-hidden className="size-3" />}
    </button>
  )
}

/** The frame both performance pages share: tabs for admins, the period, and a table to sort. */
export function PerformancePage<T>({ people, usePeople, getRowKey, renderName, measures, minWidth, notes }: PerformancePageProps<T>) {
  const role = useAuth().user!.role
  const { values, set } = useListParams(PARAMS)
  const { period, custom, error, range } = usePerformancePeriod(values)
  const query = usePeople(range ?? { from: '', to: '' }, Boolean(range))
  const sort = readSort(values.sort, measures)

  const columns: Column<T>[] = [
    { key: 'name', header: people === 'counselors' ? 'Counselor' : 'Trainer', render: row => range && renderName(row, range) },
    ...measures.map(({ key, label, width, value, format = String }): Column<T> => {
      const direction = sort?.key === key ? (sort.descending ? 'descending' : 'ascending') : undefined
      return {
        key,
        header: <SortButton label={label} direction={direction} onClick={() => set('sort', nextSort(sort, key))} />,
        width,
        align: 'right',
        sort: direction,
        render: row => {
          const figure = value(row)
          return figure === null ? '—' : format(figure)
        },
      }
    }),
  ]

  const home = `${roleHome(role)}/performance`
  const kept = new URLSearchParams(PERIOD_PARAMS.filter(key => values[key]).map(key => [key, values[key]])).toString()
  const search = kept && `?${kept}`

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Performance" subtitle={range && (range.from === range.to ? shortDate(range.from) : `${shortDate(range.from)} to ${shortDate(range.to)}`)} />
      {role === 'ADMIN' && (
        <Tabs
          label="Performance"
          items={[
            { to: `${home}${search}`, label: 'Counselors', current: people === 'counselors' },
            { to: `${home}/trainers${search}`, label: 'Trainers', current: people === 'trainers' },
          ]}
        />
      )}
      <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <PeriodFields period={period} options={performancePeriods} custom={custom} error={error} set={set} />
      </div>
      {range ? (
        <Card>
          <LoadedList
            query={query}
            rows={sortRows(query.data ?? [], sort, measures)}
            columns={columns}
            getRowKey={getRowKey}
            minWidth={minWidth}
            plural={people}
          />
          <p className="mt-4 text-xs text-ink-muted">{notes}</p>
        </Card>
      ) : (
        !error && <p className="text-sm text-ink-muted">Choose the first and last day.</p>
      )}
    </div>
  )
}
