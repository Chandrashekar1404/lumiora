import { useState } from 'react'
import { useParams } from 'react-router'
import { useAssignments, useSubmissions } from '../../api/assignments'
import type { Assignment, AssignmentSubmission } from '../../api/types'
import { roleHome } from '../../auth/roles'
import { CardError } from '../../components/dashboard/CardError'
import { CardLink } from '../../components/dashboard/CardLink'
import { ExternalLink } from '../../components/ExternalLink'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { StackedCell } from '../../components/StackedCell'
import { Badge, Button, Card, type Column } from '../../components/ui'
import { countLabel, shortDateTime } from '../../lib/format'
import { NotFoundPage } from '../NotFoundPage'
import { GradeDialog } from './GradeDialog'
import { isLate } from './isLate'

/** One assignment with everything handed in for it. */
export function SubmissionsPage() {
  const assignmentId = Number(useParams().assignmentId)
  const assignments = useAssignments()
  const assignment = assignments.data?.find(a => a.id === assignmentId)

  if (assignments.isError) return <Card><CardError onRetry={() => void assignments.refetch()} /></Card>
  if (assignments.isPending) return <Card><div aria-hidden className="h-64 animate-pulse rounded-md bg-canvas" /></Card>
  return assignment ? <Submissions assignment={assignment} /> : <NotFoundPage inline />
}

function Submissions({ assignment }: { assignment: Assignment }) {
  const submissions = useSubmissions(assignment.id)
  const [grading, setGrading] = useState<AssignmentSubmission | null>(null)
  const rows = submissions.data ?? []
  const toGrade = rows.filter(s => s.status !== 'GRADED').length

  const columns: Column<AssignmentSubmission>[] = [
    { key: 'student', header: 'Student', render: s => <StackedCell main={s.studentName} sub={s.studentEmail} /> },
    {
      key: 'submitted',
      header: 'Submitted',
      width: 200,
      render: s => (
        <span className="flex items-center gap-2">
          {shortDateTime(s.submittedAt)}
          {isLate(s, assignment) && <Badge status="warning">Late</Badge>}
        </span>
      ),
    },
    { key: 'status', header: 'Status', width: 112, render: s => (s.status === 'GRADED' ? <Badge status="success">Graded</Badge> : <Badge status="accent">To grade</Badge>) },
    { key: 'marks', header: 'Marks', width: 124, align: 'right', render: s => (s.marksAwarded === null ? '—' : `${s.marksAwarded} of ${assignment.maxMarks}`) },
    {
      key: 'actions',
      header: 'Actions',
      width: 104,
      align: 'right',
      render: s => (
        <Button size="sm" variant="secondary" aria-label={s.status === 'GRADED' ? `Change the grade of ${s.studentName}` : `Grade ${s.studentName}`} onClick={() => setGrading(s)}>
          {s.status === 'GRADED' ? 'Change' : 'Grade'}
        </Button>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={assignment.title}
        subtitle={`${assignment.batchName} · due ${shortDateTime(assignment.dueDate)} · ${assignment.maxMarks} marks${assignment.status === 'CLOSED' ? ' · closed' : ''}`}
        actions={<CardLink to={`${roleHome('TRAINER')}/assignments`}>All assignments</CardLink>}
      />
      {(assignment.description || assignment.resourceUrl) && (
        <Card title="Task">
          {assignment.description && <p className="text-sm wrap-anywhere whitespace-pre-wrap text-ink">{assignment.description}</p>}
          {assignment.resourceUrl && <p className="mt-3 text-sm first:mt-0"><ExternalLink href={assignment.resourceUrl}>Open the link</ExternalLink></p>}
        </Card>
      )}
      <Card title="Submissions" subtitle={submissions.data && `${countLabel(rows.length, 'submission', 'submissions')} · ${toGrade} to grade`}>
        <LoadedList query={submissions} rows={rows} columns={columns} getRowKey={s => s.id} minWidth={760} plural="submissions" />
      </Card>
      {grading && <GradeDialog assignment={assignment} submission={grading} onClose={() => setGrading(null)} />}
    </div>
  )
}
