import { useState } from 'react'
import { resubmit, submitAssignment } from '../../api/assignments'
import type { Assignment, AssignmentSubmission } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Dialog, DialogFooter, Input, Textarea, useToast } from '../../components/ui'
import { linkProblem } from '../../lib/link'
import { useForm } from '../../lib/useForm'

type SubmitDialogProps = { assignment: Assignment; submission?: AssignmentSubmission; onClose: () => void }

/** Hands in an assignment, or replaces what was handed in before. */
export function SubmitDialog({ assignment, submission, onClose }: SubmitDialogProps) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const [late] = useState(() => new Date(assignment.dueDate) < new Date())
  const form = useForm({
    initial: { submissionText: submission?.submissionText ?? '', fileUrl: submission?.fileUrl ?? '' },
    validate: v => ({
      submissionText: v.submissionText || v.fileUrl ? undefined : 'Write an answer or add a link',
      fileUrl: v.fileUrl ? linkProblem(v.fileUrl) : undefined,
    }),
    send: v => {
      const body = { submissionText: v.submissionText || undefined, fileUrl: v.fileUrl || undefined }
      return submission ? resubmit(submission.id, body) : submitAssignment(assignment.id, body)
    },
    onDone: () => {
      toast(`Submitted ${assignment.title}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title={assignment.title}
      description={late ? 'The due time has passed. This will be marked late.' : 'You can change your answer until it is graded or the assignment is closed.'}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <Textarea label="Your answer" rows={8} maxLength={5000} {...form.field('submissionText')} />
        <Input label="Link" type="url" maxLength={1000} autoComplete="off" hint="For example your file in Google Drive. Make sure your trainer can open it." {...form.field('fileUrl')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={submission ? 'Submit again' : 'Submit'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
