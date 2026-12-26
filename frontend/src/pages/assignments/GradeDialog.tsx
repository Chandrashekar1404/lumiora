import { gradeSubmission } from '../../api/assignments'
import type { Assignment, AssignmentSubmission } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { ExternalLink } from '../../components/ExternalLink'
import { Dialog, DialogFooter, Input, Textarea, useToast } from '../../components/ui'
import { shortDateTime } from '../../lib/format'
import { marksProblem } from '../../lib/marks'
import { useForm } from '../../lib/useForm'
import { isLate } from './isLate'

type GradeDialogProps = { assignment: Assignment; submission: AssignmentSubmission; onClose: () => void }

/** Shows what a student handed in and takes the marks for it. */
export function GradeDialog({ assignment, submission, onClose }: GradeDialogProps) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const form = useForm({
    initial: { marksAwarded: submission.marksAwarded === null ? '' : String(submission.marksAwarded), feedback: submission.feedback ?? '' },
    validate: v => ({ marksAwarded: marksProblem(v.marksAwarded, assignment.maxMarks) }),
    send: v => gradeSubmission(submission.id, { marksAwarded: Number(v.marksAwarded), feedback: v.feedback || undefined }),
    onDone: () => {
      toast(`Graded ${submission.studentName}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title={submission.studentName}
      description={`Submitted ${shortDateTime(submission.submittedAt)}${isLate(submission, assignment) ? ', after the due time' : ''}`}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        {submission.submissionText && (
          <div className="max-h-72 overflow-y-auto rounded-md border border-line p-3">
            <p className="text-sm wrap-anywhere whitespace-pre-wrap text-ink">{submission.submissionText}</p>
          </div>
        )}
        {submission.fileUrl && <p className="text-sm"><ExternalLink href={submission.fileUrl}>Open the student's link</ExternalLink></p>}
        <Input label="Marks" inputMode="decimal" maxLength={9} autoComplete="off" hint={`Out of ${assignment.maxMarks}`} {...form.field('marksAwarded')} />
        <Textarea label="Feedback" rows={4} maxLength={2000} hint="The student sees the marks and this text." {...form.field('feedback')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel="Save grade" onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
