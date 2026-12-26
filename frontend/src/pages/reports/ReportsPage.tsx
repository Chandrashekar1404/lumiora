import { useState } from 'react'
import { useOrganizations } from '../../api/organizations'
import { useAuth } from '../../auth/authContext'
import { PageHeader } from '../../components/PageHeader'
import { Input, Select } from '../../components/ui'
import { knownDate, knownId, knownValue } from '../../lib/activeFilter'
import { shortDate } from '../../lib/format'
import { periodOptions, periodRange, type DateRange, type Period } from '../../lib/periods'
import { useListParams } from '../../lib/useListParams'
import { AttendanceCard, EnrollmentCard, FinanceCards, LeadCard } from './ReportCards'

const FILTERS = ['period', 'from', 'to', 'organizationId'] as const

function rangeText({ from, to }: DateRange): string {
  if (from && to) return from === to ? shortDate(from) : `${shortDate(from)} to ${shortDate(to)}`
  if (from) return `From ${shortDate(from)}`
  return to ? `Until ${shortDate(to)}` : 'All time'
}

/** Accountants see money only: the backend refuses them the other exports, and they have no use for the rest. */
export function ReportsPage() {
  const role = useAuth().user!.role
  const isSuperAdmin = role === 'SUPER_ADMIN'
  const { values, set } = useListParams(FILTERS)
  const [today] = useState(() => new Date())
  const organizations = useOrganizations(isSuperAdmin)

  const period = (knownValue(values.period, periodOptions) || 'this-month') as Period
  const custom = { from: knownDate(values.from), to: knownDate(values.to) }
  const range = periodRange(period, today, custom)
  const undated = period === 'custom' && !range.from && !range.to
  const backwards = Boolean(range.from && range.to && range.to < range.from)
  const scope = { organizationId: isSuperAdmin ? knownId(values.organizationId) : '', ...range }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Reports" subtitle={undated || backwards ? undefined : rangeText(range)} />
      <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Period" options={periodOptions} value={period} onChange={e => set('period', e.target.value === 'this-month' ? '' : e.target.value)} />
        {period === 'custom' && (
          <>
            <Input label="From" type="date" value={custom.from} onChange={e => set('from', e.target.value)} />
            <Input label="To" type="date" value={custom.to} error={backwards ? 'The end is before the start' : undefined} onChange={e => set('to', e.target.value)} />
          </>
        )}
        {isSuperAdmin && (
          <Select
            label="Organization"
            placeholder="All organizations"
            options={(organizations.data ?? []).map(o => ({ value: String(o.id), label: o.name }))}
            value={scope.organizationId}
            onChange={e => set('organizationId', e.target.value)}
          />
        )}
      </div>
      {undated && <p className="text-sm text-ink-muted">Choose the first or last day.</p>}
      {!undated && !backwards && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <FinanceCards scope={scope} />
          {role !== 'ACCOUNTANT' && (
            <>
              <EnrollmentCard scope={scope} />
              <AttendanceCard scope={scope} />
              <LeadCard scope={scope} />
            </>
          )}
        </div>
      )}
    </div>
  )
}
