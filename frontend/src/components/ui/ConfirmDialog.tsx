import type { ReactNode } from 'react'
import { useSubmit } from '../../lib/useSubmit'
import { Dialog, DialogFooter } from './Dialog'

export type ConfirmDialogProps = {
  title: string
  /** What will happen, in plain words. */
  description: ReactNode
  confirmLabel: string
  /** For actions that are themselves a kind of cancelling. */
  cancelLabel?: string
  danger?: boolean
  onConfirm: () => Promise<unknown>
  /** Called on cancel and after the action succeeded. */
  onClose: () => void
}

export function ConfirmDialog({ title, description, confirmLabel, cancelLabel, danger, onConfirm, onClose }: ConfirmDialogProps) {
  const { submit, busy, formError } = useSubmit(onConfirm, onClose)
  return (
    <Dialog title={title} description={description} busy={busy} onClose={onClose}>
      <DialogFooter error={formError} busy={busy} submitLabel={confirmLabel} cancelLabel={cancelLabel} danger={danger} onCancel={onClose} onSubmit={() => void submit()} />
    </Dialog>
  )
}
