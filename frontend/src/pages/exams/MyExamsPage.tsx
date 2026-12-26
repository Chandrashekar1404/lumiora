import { useState } from 'react'
import { examStatusLabel, useExams, useMyResults } from '../../api/exams'
import type { Exam, ExamResult } from '../../api/types'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Card, type Column } from '../../components/ui'
import { formatPercent, localIsoDate, shortDate } from '../../lib/format'
import { examBadge, upcomingExams } from './examOrder'

const examColumns: Column<Exam>[] = [
  { key: 'name', header: 'Exam', render: e => <StackedCell main={e.name} sub={e.batchName} /> },
  { key: 'date', header: 'Date', width: 124, render: e => shortDate(e.examDate) },
  { key: 'max', header: 'Maximum marks', width: 132, align: 'right', render: e => e.maxMarks },
  { key: 'status', header: 'Status', width: 124, render: e => <Badge status={examBadge[e.status]}>{examStatusLabel[e.status]}</Badge> },
  { key: 'description', header: 'Details', render: e => <span className="wrap-break-word whitespace-normal">{e.description ?? '—'}</span> },
]

const resultColumns: Column<ExamResult>[] = [
  { key: 'name', header: 'Exam', render: r => <StackedCell main={r.examName} sub={r.batchName ?? ''} /> },
  { key: 'date', header: 'Date', width: 124, render: r => shortDate(r.examDate) },
  { key: 'marks', header: 'Marks', width: 124, align: 'right', render: r => `${r.marks} of ${r.maxMarks}` },
  { key: 'percentage', header: 'Percentage', width: 108, align: 'right', render: r => formatPercent(r.percentage) },
  { key: 'grade', header: 'Grade', width: 72, render: r => r.grade },
  { key: 'remarks', header: 'Remark', render: r => <span className="wrap-break-word whitespace-normal">{r.remarks ?? '—'}</span> },
]

/** A student's own exams and marks. */
export function MyExamsPage() {
  const [today] = useState(() => localIsoDate(new Date()))
  const exams = useExams()
  const results = useMyResults()
  // Marks may be in before anyone sets the exam to completed.
  const marked = new Set(results.data?.map(r => r.examId))
  const upcoming = upcomingExams((exams.data ?? []).filter(e => e.active && e.status !== 'COMPLETED' && !marked.has(e.id)), today)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Exams & results" />
      <Card title="Upcoming exams">
        <LoadedList query={exams} rows={upcoming} columns={examColumns} getRowKey={e => e.id} minWidth={760} plural="exams" emptyTitle="No upcoming exams" />
      </Card>
      <Card title="Results">
        <LoadedList query={results} rows={results.data ?? []} columns={resultColumns} getRowKey={r => r.id} minWidth={800} plural="results" />
      </Card>
    </div>
  )
}
