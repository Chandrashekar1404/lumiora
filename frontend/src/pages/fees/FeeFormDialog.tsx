import { useState } from 'react'
import { findBatches } from '../../api/batches'
import type { Schemas } from '../../api/contract'
import { createFee, updateFee, useUncharged } from '../../api/fees'
import type { FeeAccount } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Lookup, type LookupOption } from '../../components/Lookup'
import { Dialog, DialogFooter, Input, Select, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { formatMoney } from '../../lib/format'
import { amountProblem } from '../../lib/money'
import { useForm } from '../../lib/useForm'

type FeeFormDialogProps = { fee?: FeeAccount; onClose: () => void }

/** Adds a fee, edits `fee`, or charges it again if it was cancelled. */
export function FeeFormDialog({ fee, onClose }: FeeFormDialogProps) {
  const again = fee?.status === 'CANCELLED'
  const editing = fee && !again
  const [batch, setBatch] = useState<LookupOption | null>(null)
  const { students, hint } = useUncharged(batch?.value ?? '')
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const initial = {
    batchId: '',
    enrollmentId: fee ? String(fee.enrollmentId) : '',
    totalAmount: fee ? String(fee.totalAmount) : '',
    discountAmount: fee ? String(fee.discountAmount) : '',
    dueDate: editing ? (fee.dueDate ?? '') : '',
  }
  const form = useForm({
    initial,
    validate: v => {
      const total = amountProblem(v.totalAmount) ?? (Number(v.totalAmount) === 0 ? 'Enter an amount above 0' : undefined)
      const discount = v.discountAmount ? amountProblem(v.discountAmount) : undefined
      const tooMuch = !total && !discount && Number(v.discountAmount) > Number(v.totalAmount)
      const paid = editing ? fee.amountPaid : 0
      const belowPaid = !total && !discount && !tooMuch && Number(v.totalAmount) - Number(v.discountAmount) < paid
      return {
        batchId: fee || v.batchId ? undefined : 'Choose a batch from the list',
        enrollmentId: v.enrollmentId || !v.batchId ? undefined : 'Student is required',
        totalAmount: total ?? (belowPaid ? `${formatMoney(paid)} is already paid` : undefined),
        discountAmount: discount ?? (tooMuch ? 'The discount cannot be more than the total' : undefined),
        dueDate: editing && fee.dueDate && !v.dueDate ? 'A due date can be changed but not removed' : undefined,
      }
    },
    send: async v => {
      if (!editing) {
        return createFee({
          enrollmentId: Number(v.enrollmentId),
          totalAmount: Number(v.totalAmount),
          discountAmount: v.discountAmount ? Number(v.discountAmount) : undefined,
          dueDate: v.dueDate || undefined,
        })
      }
      const { totalAmount, discountAmount, dueDate } = changedFields(initial, v)
      const body: Schemas['FeeUpdateRequest'] = {}
      if (totalAmount) body.totalAmount = Number(totalAmount)
      if (discountAmount !== undefined) body.discountAmount = Number(discountAmount)
      if (dueDate) body.dueDate = dueDate
      if (Object.keys(body).length > 0) return updateFee(fee.id, body)
    },
    onDone: v => {
      const name = fee?.studentName ?? students.find(e => String(e.id) === v.enrollmentId)?.studentName
      toast(editing ? `Saved the fee of ${name}` : `Added a fee for ${name}`)
      void invalidateAll()
      onClose()
    },
  })
  const action = editing ? 'Save changes' : again ? 'Charge again' : 'Add fee'

  return (
    <Dialog
      title={editing ? 'Edit fee' : action}
      description={fee ? `${fee.studentName}, ${fee.batchName}` : 'For a student who was enrolled without one.'}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        {!fee && (
          <>
            <Lookup
              label="Batch"
              placeholder="Type a name or code"
              queryKey={['batches', 'any']}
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
              options={students.map(e => ({ value: String(e.id), label: `${e.studentName} (${e.studentEmail})` }))}
              disabled={students.length === 0}
              hint={hint}
              {...form.field('enrollmentId')}
            />
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Total" inputMode="decimal" maxLength={13} autoComplete="off" {...form.field('totalAmount')} />
          <Input label="Discount" inputMode="decimal" maxLength={13} autoComplete="off" placeholder="0" {...form.field('discountAmount')} />
        </div>
        <Input label="Due date" type="date" {...form.field('dueDate')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={action} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
