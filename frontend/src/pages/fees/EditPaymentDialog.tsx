import type { Schemas } from '../../api/contract'
import { paymentMethodLabel, updatePayment } from '../../api/payments'
import type { Payment } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { formatMoney } from '../../lib/format'
import { useForm } from '../../lib/useForm'
import { offlineMethods } from './methods'

/** Corrects how a payment was made. Its amount and date are fixed. */
export function EditPaymentDialog({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const online = payment.gatewayPaymentId !== null
  const methods = offlineMethods.includes(payment.paymentMethod) ? offlineMethods : [payment.paymentMethod, ...offlineMethods]

  const initial: Record<'paymentMethod' | 'referenceNumber' | 'notes', string> = {
    paymentMethod: payment.paymentMethod,
    referenceNumber: payment.referenceNumber ?? '',
    notes: payment.notes ?? '',
  }
  const form = useForm({
    initial,
    validate: () => ({}),
    send: async v => {
      const changes = changedFields(initial, v)
      if (Object.keys(changes).length > 0) return updatePayment(payment.id, changes as Schemas['PaymentUpdateRequest'])
    },
    onDone: () => {
      toast(`Saved payment ${payment.receiptNumber}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title="Edit payment"
      description={
        online
          ? `${formatMoney(payment.amount)}, paid online. Refunds go through Razorpay.`
          : `${formatMoney(payment.amount)}. If the amount or date is wrong, cancel the payment and record it again.`
      }
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Method" disabled={online} options={methods.map(m => ({ value: m, label: paymentMethodLabel[m] }))} {...form.field('paymentMethod')} />
          <Input label="Reference" maxLength={100} autoComplete="off" {...form.field('referenceNumber')} />
        </div>
        <Textarea label="Notes" maxLength={500} {...form.field('notes')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel="Save changes" onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
