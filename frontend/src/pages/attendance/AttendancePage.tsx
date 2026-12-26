import { useState } from 'react'
import { useSheet } from '../../api/attendance'
import { useTeachingBatches } from '../../api/batches'
import type { Batch } from '../../api/types'
import { CardError } from '../../components/dashboard/CardError'
import { PageHeader } from '../../components/PageHeader'
import { Card, EmptyState, Input, Select } from '../../components/ui'
import { localIsoDate, shortDate } from '../../lib/format'
import { useListParams } from '../../lib/useListParams'
import { useUnsaved } from '../../lib/useUnsaved'
import { AttendanceSheet } from './AttendanceSheet'
import { changedRows, type Marks } from './marks'

const FILTERS = ['batchId', 'date'] as const
const noMarks: Marks = {}

const skeleton = <Card><div aria-hidden className="h-64 animate-pulse rounded-md bg-canvas" /></Card>

/** The days attendance can be marked for: from the batch's first day to today or its last day. */
function daysOf(batch: Batch, today: string) {
  return { first: batch.startDate, last: batch.endDate < today ? batch.endDate : today }
}

/** Marks one batch for one day. Trainers get their own batches, admins all of them. */
export function AttendancePage() {
  const [today] = useState(() => localIsoDate(new Date()))
  const { values, set } = useListParams(FILTERS)
  const { batches, options, hint, isPending } = useTeachingBatches()
  const batch = batches.find(b => String(b.id) === values.batchId) ?? (batches.length === 1 ? batches[0] : undefined)
  const days = batch && daysOf(batch, today)
  const started = days !== undefined && days.first <= today
  const allowed = (day: string) => days !== undefined && days.first <= day && day <= days.last
  const date = allowed(values.date) ? values.date : (days?.last ?? today)
  /** A day being typed that cannot be used. */
  const [wrongDay, setWrongDay] = useState<string | null>(null)

  const sheet = useSheet(batch && started ? batch.id : null, date)
  // Kept with the sheet they belong to, so marks can never end up on another day or batch.
  const sheetId = `${batch?.id}/${date}`
  const [entered, setEntered] = useState({ sheetId, marks: noMarks })
  const marks = entered.sheetId === sheetId ? entered.marks : noMarks
  const { ask, dialog } = useUnsaved(changedRows(sheet.data ?? [], marks).length > 0)

  function content() {
    if (hint && batches.length === 0) return <Card><EmptyState title="Couldn't load the batches" description="Reload the page to try again." /></Card>
    if (isPending) return skeleton
    if (batches.length === 0) return <Card><EmptyState title="No upcoming or ongoing batches" /></Card>
    if (!batch) return <Card><EmptyState title="Choose a batch to mark attendance" /></Card>
    if (!started) {
      return <Card><EmptyState title={`${batch.name} starts on ${shortDate(batch.startDate)}`} description="Attendance can be marked from that day." /></Card>
    }
    if (sheet.isError) return <Card><CardError onRetry={() => void sheet.refetch()} /></Card>
    if (!sheet.data) return skeleton
    if (sheet.data.length === 0) return <Card><EmptyState title="Nobody is enrolled in this batch" /></Card>
    return <AttendanceSheet batchId={batch.id} date={date} rows={sheet.data} marks={marks} setMarks={m => setEntered({ sheetId, marks: m })} />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Attendance" subtitle={batch && batch.courseName} />
      <div className="grid items-start gap-3 sm:grid-cols-[280px_200px]">
        <Select
          label="Batch"
          placeholder={batch ? undefined : 'Choose a batch'}
          options={options}
          hint={batches.length > 0 ? hint : undefined}
          value={batch ? String(batch.id) : ''}
          onChange={e => {
            const next = e.target.value
            ask(() => set('batchId', next))
          }}
        />
        {batch && started && (
          <Input
            label="Day"
            type="date"
            min={days.first}
            max={days.last}
            value={wrongDay ?? date}
            error={wrongDay !== null ? `Choose a day from ${shortDate(days.first)} to ${shortDate(days.last)}` : undefined}
            onChange={e => {
              const next = e.target.value
              if (!allowed(next)) return setWrongDay(next)
              setWrongDay(null)
              ask(() => set('date', next))
            }}
            // The sheet below still shows the day before the wrong one.
            onBlur={() => setWrongDay(null)}
          />
        )}
      </div>
      {content()}
      {dialog}
    </div>
  )
}
