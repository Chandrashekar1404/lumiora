import { useState, type ReactNode } from 'react'
import { dueState, useAssignments, useMySubmissions } from '../../api/assignments'
import type { Assignment, AssignmentSubmission } from '../../api/types'
import { CardError } from '../../components/dashboard/CardError'
import { ExternalLink } from '../../components/ExternalLink'
import { PageHeader } from '../../components/PageHeader'
import { Badge, Button, Card, EmptyState } from '../../components/ui'
import { shortDateTime } from '../../lib/format'
import { isLate } from './isLate'
import { SubmitDialog } from './SubmitDialog'

function Item({ title, detail, aside, children }: { title: string; detail?: string; aside?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-60">
        <h3 className="text-sm font-medium wrap-break-word text-ink">{title}</h3>
        {detail && <p className="mt-0.5 text-xs text-ink-muted">{detail}</p>}
        {children && <div className="mt-2 flex flex-col gap-2 text-sm text-ink">{children}</div>}
      </div>
      {aside && <div className="flex shrink-0 items-center gap-3">{aside}</div>}
    </li>
  )
}

const list = (children: ReactNode) => <ul className="divide-y divide-line">{children}</ul>
const longText = (text: string) => <p className="wrap-anywhere whitespace-pre-wrap">{text}</p>

function Task({ assignment }: { assignment: Assignment }) {
  return (
    <>
      {assignment.description && longText(assignment.description)}
      {assignment.resourceUrl && <p><ExternalLink href={assignment.resourceUrl}>Open the link</ExternalLink></p>}
    </>
  )
}

const detailOf = (a: Assignment) => `${a.batchName} · due ${shortDateTime(a.dueDate)} · ${a.maxMarks} marks`

/** A student's assignments: what is left to do, and what became of the rest. */
export function MyAssignmentsPage() {
  const [now] = useState(() => new Date())
  const assignments = useAssignments()
  const submissions = useMySubmissions()
  const [open, setOpen] = useState<{ assignment: Assignment; submission?: AssignmentSubmission } | null>(null)

  function content() {
    // Without the submissions, handed-in work would look missing.
    if (assignments.isError || submissions.isError) {
      return (
        <Card>
          <CardError
            onRetry={() => {
              void assignments.refetch()
              void submissions.refetch()
            }}
          />
        </Card>
      )
    }
    if (!assignments.data || !submissions.data) return <Card><div aria-hidden className="h-64 animate-pulse rounded-md bg-canvas" /></Card>

    const byId = new Map(assignments.data.map(a => [a.id, a]))
    const handedIn = new Set(submissions.data.map(s => s.assignmentId))
    const missing = assignments.data.filter(a => !handedIn.has(a.id))
    const todo = missing.filter(a => a.status === 'OPEN')
    const missed = missing.filter(a => a.status === 'CLOSED')
    const waiting = submissions.data.filter(s => s.status !== 'GRADED')
    const graded = submissions.data.filter(s => s.status === 'GRADED')

    return (
      <>
        <Card title="To do">
          {todo.length === 0 && <EmptyState title="Nothing to submit" />}
          {todo.length > 0 && list(todo.map(a => {
            const due = dueState(a.dueDate, now)
            return (
              <Item
                key={a.id}
                title={a.title}
                detail={detailOf(a)}
                aside={
                  <>
                    {due === 'overdue' && <Badge status="danger">Overdue</Badge>}
                    {due === 'today' && <Badge status="warning">Due today</Badge>}
                    <Button size="sm" aria-label={`Submit ${a.title}`} onClick={() => setOpen({ assignment: a })}>Submit</Button>
                  </>
                }
              >
                <Task assignment={a} />
              </Item>
            )
          }))}
        </Card>
        {waiting.length > 0 && (
          <Card title="Submitted" subtitle="Not graded yet">
            {list(waiting.map(s => {
              // Missing when the student has left the batch or the assignment was removed.
              const a = byId.get(s.assignmentId)
              return (
                <Item
                  key={s.id}
                  title={s.assignmentTitle}
                  detail={`Submitted ${shortDateTime(s.submittedAt)}${a ? ` · due ${shortDateTime(a.dueDate)}` : ''}`}
                  aside={
                    <>
                      {a && isLate(s, a) && <Badge status="warning">Late</Badge>}
                      {a?.status === 'OPEN' && (
                        <Button size="sm" variant="secondary" aria-label={`Change your answer to ${a.title}`} onClick={() => setOpen({ assignment: a, submission: s })}>
                          Change
                        </Button>
                      )}
                    </>
                  }
                >
                  {a && <Task assignment={a} />}
                </Item>
              )
            }))}
          </Card>
        )}
        {graded.length > 0 && (
          <Card title="Graded">
            {list(graded.map(s => {
              const a = byId.get(s.assignmentId)
              return (
                <Item
                  key={s.id}
                  title={s.assignmentTitle}
                  detail={`Submitted ${shortDateTime(s.submittedAt)}`}
                  aside={<span className="text-sm font-medium tabular-nums text-ink">{a ? `${s.marksAwarded} of ${a.maxMarks}` : `${s.marksAwarded} marks`}</span>}
                >
                  {s.feedback && longText(s.feedback)}
                </Item>
              )
            }))}
          </Card>
        )}
        {missed.length > 0 && (
          <Card title="Closed without your answer">{list(missed.map(a => <Item key={a.id} title={a.title} detail={detailOf(a)} />))}</Card>
        )}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Assignments" />
      {content()}
      {open && <SubmitDialog assignment={open.assignment} submission={open.submission} onClose={() => setOpen(null)} />}
    </div>
  )
}
