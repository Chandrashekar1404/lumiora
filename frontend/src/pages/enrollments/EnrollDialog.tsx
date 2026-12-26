import { useState } from 'react'
import { enroll } from '../../api/enrollments'
import { findStudents } from '../../api/people'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { BatchTermsFields } from '../../components/BatchTermsFields'
import { Lookup, type LookupOption } from '../../components/Lookup'
import { Dialog, DialogFooter, Textarea, useToast } from '../../components/ui'
import { noTerms, useBatchTerms } from '../../lib/useBatchTerms'
import { useForm } from '../../lib/useForm'

export function EnrollDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const terms = useBatchTerms()
  const [student, setStudent] = useState<LookupOption | null>(null)
  const form = useForm({
    initial: { ...noTerms, studentId: '', notes: '' },
    validate: v => ({ ...terms.problems(v), studentId: v.studentId ? undefined : 'Choose a student from the list' }),
    send: v => enroll({ ...terms.body(v), studentId: Number(v.studentId), notes: v.notes || undefined }),
    onDone: () => {
      toast(`${student?.label} is now enrolled in ${terms.batch?.label}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog title="Enroll student" description="A student who left a batch can be enrolled in it again." busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Lookup
          label="Student"
          placeholder="Type a name, email or phone"
          queryKey={['students']}
          load={findStudents}
          error={form.field('studentId').error}
          selected={student}
          onSelect={option => {
            setStudent(option)
            form.set('studentId', option?.value ?? '')
          }}
        />
        <BatchTermsFields terms={terms} form={form} />
        <Textarea label="Notes" maxLength={500} {...form.field('notes')} />
        <div><DialogFooter error={form.formError} busy={form.busy} submitLabel="Enroll student" onCancel={onClose} /></div>
      </form>
    </Dialog>
  )
}
