import { useQueryClient } from '@tanstack/react-query'
import { attendanceLabel, saveSheet, sheetKey } from '../../api/attendance'
import type { AttendanceStatus, SheetRow } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Button, Card, Input, useToast } from '../../components/ui'
import { cn } from '../../lib/cn'
import { countLabel, longDate, parseIsoDate } from '../../lib/format'
import { useSubmit } from '../../lib/useSubmit'

const statuses = Object.keys(attendanceLabel) as AttendanceStatus[]

export type Mark = { status: AttendanceStatus | null; remarks: string }
/** What was changed on the sheet and is not saved yet, by student. */
export type Marks = Record<number, Mark>

const stored = (row: SheetRow): Mark => ({ status: row.status, remarks: row.remarks ?? '' })

/** The rows that differ from what is stored. */
export function changedRows(rows: SheetRow[], marks: Marks): SheetRow[] {
  return rows.filter(row => {
    const mark = marks[row.studentId]
    return mark?.status && (mark.status !== row.status || mark.remarks.trim() !== stored(row).remarks)
  })
}

function countsText(marks: Mark[]): string {
  const missing = marks.filter(m => !m.status).length
  return [
    ...statuses.map(s => [marks.filter(m => m.status === s).length, attendanceLabel[s].toLowerCase()] as const),
    [missing, 'not marked'] as const,
  ].filter(([n]) => n > 0).map(([n, label]) => `${n} ${label}`).join(' · ')
}

type AttendanceSheetProps = {
  batchId: number
  date: string
  rows: SheetRow[]
  marks: Marks
  setMarks: (marks: Marks) => void
}

/** One line per student. The marks live in the page, which asks before they are lost. */
export function AttendanceSheet({ batchId, date, rows, marks, setMarks }: AttendanceSheetProps) {
  const client = useQueryClient()
  const invalidateAll = useInvalidateAll()
  const toast = useToast()
  const current = (row: SheetRow) => marks[row.studentId] ?? stored(row)
  const change = (row: SheetRow, part: Partial<Mark>) => setMarks({ ...marks, [row.studentId]: { ...current(row), ...part } })
  const changed = changedRows(rows, marks)
  const unmarked = rows.filter(row => !current(row).status)

  const { submit, busy, formError } = useSubmit(
    async () => {
      const saved = await saveSheet({
        batchId,
        attendanceDate: date,
        records: changed.map(row => {
          const { status, remarks } = current(row)
          return { studentId: row.studentId, status: status!, remarks: remarks.trim() || undefined }
        }),
      })
      // At once, so the sheet never falls back to the old values while it loads again.
      const byStudent = new Map(saved.map(r => [r.studentId, r]))
      client.setQueryData<SheetRow[]>(sheetKey(batchId, date), old =>
        old?.map(row => {
          const record = byStudent.get(row.studentId)
          return record ? { ...row, attendanceId: record.id, status: record.status, remarks: record.remarks } : row
        }),
      )
    },
    () => {
      toast(`Saved attendance of ${countLabel(changed.length, 'student', 'students')}`)
      setMarks({})
      void invalidateAll()
    },
  )

  return (
    <Card
      title={longDate(parseIsoDate(date))}
      subtitle={countsText(rows.map(current))}
      actions={
        unmarked.length > 0 && (
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => setMarks({ ...marks, ...Object.fromEntries(unmarked.map(row => [row.studentId, { ...current(row), status: 'PRESENT' as const }])) })}
          >
            Mark the rest present
          </Button>
        )
      }
    >
      <ul className="divide-y divide-line">
        {rows.map(row => {
          const mark = current(row)
          return (
            <li key={row.studentId}>
              <fieldset disabled={busy} className="grid min-w-0 items-center gap-x-5 gap-y-2.5 py-3 lg:grid-cols-[minmax(0,1fr)_auto_220px]">
                <legend className="sr-only">{row.studentName}</legend>
                <div aria-hidden className="min-w-0">
                  <p className="truncate text-sm text-ink" title={row.studentName}>{row.studentName}</p>
                  <p className="truncate text-xs text-ink-muted" title={row.studentEmail}>{row.studentEmail}</p>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {statuses.map(status => (
                    <label
                      key={status}
                      className={cn(
                        'flex h-9 cursor-pointer items-center justify-center rounded-md border px-2 text-xs whitespace-nowrap has-focus-visible:ring-2 has-focus-visible:ring-accent sm:text-sm lg:w-20',
                        mark.status === status ? 'border-accent font-medium text-accent' : 'border-line text-ink-muted hover:bg-canvas',
                      )}
                    >
                      <input
                        type="radio"
                        className="sr-only"
                        name={`status-${row.studentId}`}
                        checked={mark.status === status}
                        onChange={() => change(row, { status })}
                      />
                      {attendanceLabel[status]}
                    </label>
                  ))}
                </div>
                <Input
                  label="Remark"
                  hideLabel
                  placeholder="Remark"
                  maxLength={500}
                  autoComplete="off"
                  disabled={!mark.status}
                  value={mark.remarks}
                  onChange={e => change(row, { remarks: e.target.value })}
                />
              </fieldset>
            </li>
          )
        })}
      </ul>
      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line bg-surface px-1 pt-4">
        {formError ? (
          <p role="alert" className="mr-auto text-sm text-danger">{formError}</p>
        ) : (
          <p className="mr-auto text-xs text-ink-muted">Students newly marked absent are notified.</p>
        )}
        <Button loading={busy} disabled={changed.length === 0} onClick={() => void submit()}>Save attendance</Button>
      </div>
    </Card>
  )
}
