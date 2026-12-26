import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { useSheet } from '../../api/attendance'
import { createResult, removeResult, resultsKey, updateResult, useExamResults, useExams } from '../../api/exams'
import type { Exam, ExamResult } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/authContext'
import { roleHome } from '../../auth/roles'
import { CardError } from '../../components/dashboard/CardError'
import { CardLink } from '../../components/dashboard/CardLink'
import { PageHeader } from '../../components/PageHeader'
import { Button, Card, ConfirmDialog, EmptyState, Input, useToast } from '../../components/ui'
import { countLabel, formatPercent, localIsoDate, shortDate } from '../../lib/format'
import { marksProblem } from '../../lib/marks'
import { useSubmit } from '../../lib/useSubmit'
import { useUnsaved } from '../../lib/useUnsaved'
import { NotFoundPage } from '../NotFoundPage'
import { isChanged, isRemoval, resultRows, storedEntry, trimmedEntry, type Entries, type Entry, type ResultRow } from './resultRows'

const skeleton = <Card><div aria-hidden className="h-64 animate-pulse rounded-md bg-canvas" /></Card>

function fixedReason(exam: Exam): string | null {
  if (!exam.active) return 'This exam is inactive, so its results are fixed.'
  return exam.status === 'CANCELLED' ? 'This exam was cancelled, so its results are fixed.' : null
}

/** Enters the marks of one exam: one line per student, saved together. */
export function ResultsPage() {
  const examId = Number(useParams().examId)
  const exams = useExams()
  const exam = exams.data?.find(e => e.id === examId)

  if (exams.isError) return <Card><CardError onRetry={() => void exams.refetch()} /></Card>
  if (exams.isPending) return skeleton
  return exam ? <ExamResults key={exam.id} exam={exam} /> : <NotFoundPage inline />
}

function ExamResults({ exam }: { exam: Exam }) {
  const role = useAuth().user!.role
  const [today] = useState(() => localIsoDate(new Date()))
  // Trainers cannot list students; the attendance sheet of any day names everyone enrolled.
  const students = useSheet(exam.batchId, today)
  const results = useExamResults(exam.id)
  const rows = students.data && results.data && resultRows(students.data, results.data)
  const reason = fixedReason(exam)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Results of ${exam.name}`}
        subtitle={`${exam.batchName} · ${shortDate(exam.examDate)} · maximum ${exam.maxMarks} marks`}
        actions={<CardLink to={`${roleHome(role)}/exams`}>All exams</CardLink>}
      />
      {students.isError || results.isError ? (
        <Card>
          <CardError
            onRetry={() => {
              void students.refetch()
              void results.refetch()
            }}
          />
        </Card>
      ) : !rows ? (
        skeleton
      ) : rows.length === 0 ? (
        <Card><EmptyState title="Nobody is enrolled in this batch" /></Card>
      ) : (
        <ResultsForm exam={exam} rows={rows} fixed={reason} />
      )}
    </div>
  )
}

function ResultsForm({ exam, rows, fixed }: { exam: Exam; rows: ResultRow[]; fixed: string | null }) {
  const client = useQueryClient()
  const invalidateAll = useInvalidateAll()
  const toast = useToast()
  const form = useRef<HTMLFormElement>(null)
  const [entries, setEntries] = useState<Entries>({})
  const [problems, setProblems] = useState<Record<number, string>>({})
  const [summary, setSummary] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  const changed = rows.filter(row => isChanged(row, entries))
  const removals = changed.filter(row => isRemoval(row, entries))
  const { dialog } = useUnsaved(changed.length > 0)

  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [problems])

  const change = (row: ResultRow, part: Partial<Entry>) =>
    setEntries(prev => ({ ...prev, [row.studentId]: { ...(prev[row.studentId] ?? storedEntry(row)), ...part } }))

  async function saveRow(row: ResultRow): Promise<ExamResult> {
    const { marks, remarks } = trimmedEntry(row, entries)
    if (row.result && isRemoval(row, entries)) {
      await removeResult(row.result.id)
      return { ...row.result, active: false }
    }
    if (row.result) return updateResult(row.result.id, { marks: Number(marks), remarks, active: true })
    return createResult(exam.id, { studentId: row.studentId, marks: Number(marks), remarks: remarks || undefined })
  }

  // One after another: a refused row must not undo or stop the others.
  const { submit, busy } = useSubmit(
    async () => {
      const failed: Record<number, string> = {}
      let saved = 0
      for (const row of changed) {
        try {
          const result = await saveRow(row)
          saved += 1
          client.setQueryData<ExamResult[]>(resultsKey(exam.id), old => [...(old ?? []).filter(r => r.studentId !== row.studentId), { ...result, studentId: row.studentId }])
          setEntries(prev => Object.fromEntries(Object.entries(prev).filter(([id]) => id !== String(row.studentId))))
        } catch (err) {
          failed[row.studentId] = err instanceof ApiError ? err.message : 'Something went wrong. Try again.'
        }
      }
      const notSaved = Object.keys(failed).length
      setProblems(failed)
      setSummary(notSaved > 0 ? `${saved} saved, ${notSaved} not saved` : null)
      if (notSaved === 0) toast(`Saved ${countLabel(saved, 'result', 'results')}`)
      if (saved > 0) void invalidateAll()
    },
    () => {},
  )

  function check() {
    const found: Record<number, string> = {}
    for (const row of changed) {
      const problem = isRemoval(row, entries) ? undefined : marksProblem(trimmedEntry(row, entries).marks, exam.maxMarks)
      if (problem) found[row.studentId] = problem
    }
    setProblems(found)
    setSummary(null)
    if (Object.keys(found).length > 0) return
    if (removals.length > 0) setConfirming(true)
    else void submit()
  }

  const entered = rows.filter(r => r.result?.active).length
  return (
    <Card title="Marks" subtitle={`${entered} of ${countLabel(rows.length, 'student has a result', 'students have results')}`}>
      {fixed && <p className="mb-2 text-sm text-ink-muted">{fixed}</p>}
      <form
        ref={form}
        noValidate
        onSubmit={e => {
          e.preventDefault()
          if (changed.length > 0) check()
        }}
      >
        <ul className="divide-y divide-line">
          {rows.map(row => {
            const entry = entries[row.studentId] ?? storedEntry(row)
            const result = row.result?.active && !isChanged(row, entries) ? row.result : undefined
            return (
              <li key={row.studentId}>
                <fieldset disabled={busy || fixed !== null} className="grid min-w-0 grid-cols-[120px_1fr] items-start gap-x-4 gap-y-2.5 py-3 lg:grid-cols-[minmax(0,1fr)_120px_112px_260px]">
                  <legend className="sr-only">{row.name}</legend>
                  <div aria-hidden className="col-span-2 min-w-0 lg:col-span-1">
                    <p className="truncate text-sm text-ink" title={row.name}>{row.name}</p>
                    <p className="truncate text-xs text-ink-muted" title={row.email}>{row.email}</p>
                  </div>
                  <Input
                    label="Marks"
                    hideLabel
                    placeholder={`of ${exam.maxMarks}`}
                    inputMode="decimal"
                    maxLength={9}
                    autoComplete="off"
                    className="tabular-nums"
                    value={entry.marks}
                    error={problems[row.studentId]}
                    onChange={e => change(row, { marks: e.target.value })}
                  />
                  <p className="self-center text-sm tabular-nums text-ink-muted">{result && `${formatPercent(result.percentage)} · ${result.grade}`}</p>
                  <div className="col-span-2 lg:col-span-1">
                    <Input label="Remark" hideLabel placeholder="Remark" maxLength={500} autoComplete="off" value={entry.remarks} onChange={e => change(row, { remarks: e.target.value })} />
                  </div>
                </fieldset>
              </li>
            )
          })}
        </ul>
        {fixed === null && (
          <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line bg-surface px-1 pt-4">
            {summary ? (
              <p role="alert" className="mr-auto text-sm text-danger">{summary}</p>
            ) : (
              <p className="mr-auto text-xs text-ink-muted">Each student is told their marks as soon as you save a new result.</p>
            )}
            <Button type="submit" loading={busy} disabled={changed.length === 0}>Save results</Button>
          </div>
        )}
      </form>
      {confirming && (
        <ConfirmDialog
          title={`Remove ${countLabel(removals.length, 'result', 'results')}?`}
          description={`${removals.map(r => r.name).join(', ')}: the marks are empty, so the result is taken away and the student no longer sees it.`}
          confirmLabel="Remove and save"
          cancelLabel="Go back"
          danger
          // The progress shows on the page, row by row.
          onConfirm={async () => void submit()}
          onClose={() => setConfirming(false)}
        />
      )}
      {dialog}
    </Card>
  )
}
