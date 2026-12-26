import { cancelPayment } from '../../api/payments'
import type { Payment } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Dialog, DialogFooter, Textarea, useToast } from '../../components/ui'
import { formatMoney } from '../../lib/format'
import { useForm } from '../../lib/useForm'

export function CancelPaymentDialog({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const form = useForm({
    initial: { reason: '' },
    validate: v => ({ reason: v.reason ? undefined : 'Reason is required' }),
    send: v => cancelPayment(payment.id, v.reason),
    onDone: () => {
      toast(`Cancelled payment ${payment.receiptNumber}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title="Cancel this payment?"
      description={`${payment.receiptNumber} from ${payment.studentName}. ${formatMoney(payment.amount)} goes back to the balance. This can't be undone.`}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <Textarea label="Reason" maxLength={500} {...form.field('reason')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel="Cancel payment" cancelLabel="Go back" danger onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
