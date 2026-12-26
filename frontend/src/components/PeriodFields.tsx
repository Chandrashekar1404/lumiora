import { periodOptions, type Period } from '../lib/periods'
import { Input, Select } from './ui'

type PeriodFieldsProps = {
  period: Period
  options?: { value: string; label: string }[]
  custom: { from: string; to: string }
  /** What is wrong with the custom dates. */
  error?: string
  set: (key: 'period' | 'from' | 'to', value: string) => void
}

/** The period and, for custom dates, its first and last day. This month is the default, so it stays out of the URL. */
export function PeriodFields({ period, options = periodOptions, custom, error, set }: PeriodFieldsProps) {
  return (
    <>
      <Select label="Period" options={options} value={period} onChange={e => set('period', e.target.value === 'this-month' ? '' : e.target.value)} />
      {period === 'custom' && (
        <>
          <Input label="From" type="date" value={custom.from} onChange={e => set('from', e.target.value)} />
          <Input label="To" type="date" value={custom.to} error={error} onChange={e => set('to', e.target.value)} />
        </>
      )}
    </>
  )
}
