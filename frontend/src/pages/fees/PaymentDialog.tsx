import { useState } from 'react'
import { ApiError } from '../../api/client'
import { paymentMethodLabel, recordPayment } from '../../api/payments'
import type { FeeAccount, PaymentMethod } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Button, Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { formatMoney, localIsoDate } from '../../lib/format'
import { amountProblem, paymentProblem } from '../../lib/money'
import { useForm } from '../../lib/useForm'
import { offlineMethods } from './methods'

/** Records money received for `fee`. */
export function PaymentDialog({ fee, onClose }: { fee: FeeAccount; onClose: () => void }) {
  const [today] = useState(() => localIsoDate(new Date()))
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const form = useForm({
    initial: { amount: '', paymentDate: today, paymentMethod: '', referenceNumber: '', installmentNumber: '', notes: '' },
    validate: v => ({
      amount: paymentProblem(v.amount, fee.balanceAmount),
      paymentDate: !v.paymentDate ? 'Date is required' : v.paymentDate > today ? 'The date cannot be in the future' : undefined,
      paymentMethod: v.paymentMethod ? undefined : 'Method is required',
      installmentNumber: !v.installmentNumber || /^[1-9]\d{0,3}$/.test(v.installmentNumber) ? undefined : 'Enter a whole number from 1',
    }),
    send: async v => {
      try {
        await recordPayment(fee.id, {
          amount: Number(v.amount),
          paymentDate: v.paymentDate,
          paymentMethod: v.paymentMethod as PaymentMethod,
          referenceNumber: v.referenceNumber || undefined,
          installmentNumber: v.installmentNumber ? Number(v.installmentNumber) : undefined,
          notes: v.notes || undefined,
        })
      } catch (err) {
        // The balance may have changed, or the payment may be there although no answer came.
        void invalidateAll()
        if (err instanceof ApiError && err.status !== 0 && err.status < 500) throw err
        throw new ApiError(0, 'This payment may have been saved. Check the list below before you record it again.')
      }
    },
    onDone: v => {
      toast(`Recorded ${formatMoney(Number(v.amount))} from ${fee.studentName}`)
      void invalidateAll()
      onClose()
    },
  })
  const amount = form.values.amount.trim()

  return (
    <Dialog title="Record payment" description={`${fee.studentName}, ${fee.batchName}`} busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <Input label="Amount" inputMode="decimal" maxLength={13} autoComplete="off" hint={`Balance ${formatMoney(fee.balanceAmount)}`} {...form.field('amount')} />
          </div>
          {/* Level with the input, below its label. */}
          <Button variant="secondary" className="mt-6.5" onClick={() => form.set('amount', String(fee.balanceAmount))}>Pay in full</Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Date" type="date" max={today} {...form.field('paymentDate')} />
          <Select label="Method" placeholder="Choose a method" options={offlineMethods.map(m => ({ value: m, label: paymentMethodLabel[m] }))} {...form.field('paymentMethod')} />
          <Input label="Reference" maxLength={100} autoComplete="off" {...form.field('referenceNumber')} />
          <Input label="Installment number" inputMode="numeric" maxLength={4} autoComplete="off" {...form.field('installmentNumber')} />
        </div>
        <Textarea label="Notes" maxLength={500} rows={2} {...form.field('notes')} />
        <div>
          <DialogFooter
            error={form.formError}
            busy={form.busy}
            submitLabel={amountProblem(amount) ? 'Record payment' : `Record ${formatMoney(Number(amount))}`}
            onCancel={onClose}
          />
        </div>
      </form>
    </Dialog>
  )
}
