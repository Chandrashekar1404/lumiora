import { useState } from 'react'
import { findBatches } from '../../api/batches'
import { issueCertificate } from '../../api/certificates'
import { useCompletedEnrollments } from '../../api/enrollments'
import { toOptions } from '../../api/query'
import type { Certificate } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Lookup, type LookupOption } from '../../components/Lookup'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { useForm } from '../../lib/useForm'

/** Issues a certificate to someone who completed a batch and has none yet. */
export function IssueCertificateDialog({ certificates, onClose }: { certificates: Certificate[]; onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const [batch, setBatch] = useState<LookupOption | null>(null)
  const completed = useCompletedEnrollments(batch?.value ?? '')
  const enrollments = completed.data?.content ?? []
  const { options, hint } = toOptions(completed.data, completed.isError, e => ({ value: String(e.id), label: `${e.studentName} (${e.studentEmail})` }))
  const certified = new Set(certificates.map(c => String(c.enrollmentId)))
  const open = options.filter(o => !certified.has(o.value))

  const form = useForm({
    initial: { batchId: '', enrollmentId: '', achievement: '', remarks: '' },
    validate: v => ({
      batchId: v.batchId ? undefined : 'Choose a batch from the list',
      enrollmentId: !v.batchId || v.enrollmentId ? undefined : 'Student is required',
    }),
    send: v => issueCertificate({ enrollmentId: Number(v.enrollmentId), achievement: v.achievement || undefined, remarks: v.remarks || undefined }),
    onDone: v => {
      toast(`Issued a certificate to ${enrollments.find(e => String(e.id) === v.enrollmentId)?.studentName}`)
      void invalidateAll()
      onClose()
    },
  })
  const nobody = completed.isSuccess && open.length === 0

  return (
    <Dialog title="Issue certificate" description="The student is notified and can download it." busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Lookup
          label="Batch"
          placeholder="Type a name or code"
          queryKey={['batches']}
          load={findBatches}
          error={form.field('batchId').error}
          selected={batch}
          onSelect={option => {
            setBatch(option)
            form.set('batchId', option?.value ?? '')
            form.set('enrollmentId', '')
          }}
        />
        <Select
          label="Student"
          placeholder="Choose a student"
          options={open}
          disabled={open.length === 0}
          hint={nobody ? 'No one in this batch has completed it without a certificate. Mark enrollments as completed first.' : hint}
          {...form.field('enrollmentId')}
        />
        <Input label="Achievement" maxLength={500} autoComplete="off" placeholder="With distinction" hint="Printed on the certificate." {...form.field('achievement')} />
        <Textarea label="Remarks" maxLength={1000} {...form.field('remarks')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel="Issue certificate" onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
