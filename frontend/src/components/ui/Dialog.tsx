import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './Button'

export type DialogProps = {
  title: string
  description?: ReactNode
  onClose: () => void
  /** A request is running: the dialog cannot be closed until it ends. */
  busy?: boolean
  children: ReactNode
}

/** A modal dialog. Render it only while it is open, so nothing typed carries over to the next time. */
export function Dialog({ title, description, onClose, busy = false, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current!
    const opener = document.activeElement
    dialog.showModal()
    body.current!.querySelector<HTMLElement>('input, select, textarea, button, a[href]')?.focus()
    return () => {
      dialog.close()
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={e => {
        e.preventDefault()
        if (!busy) onClose()
      }}
      // The browser can close a dialog without asking (Escape twice). A close event from our own cleanup finds it gone or open again.
      onClose={() => ref.current && !ref.current.open && onClose()}
      onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}
      // Text settings are reset because a dialog inherits them from where it is written, e.g. a table cell.
      className="shell-fade m-auto text-left font-sans text-sm whitespace-normal max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-120 overflow-y-auto rounded-lg border border-line bg-surface text-ink shadow-lg backdrop:bg-ink/30"
    >
      <div className="p-5 sm:p-6">
        <header className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="min-w-0 text-lg wrap-break-word text-ink">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
            className="-mt-1 -mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:opacity-60"
          >
            <X aria-hidden className="size-5" />
          </button>
        </header>
        {description && <div id={descriptionId} className="mt-1 text-sm text-ink-muted">{description}</div>}
        <div ref={body} className="mt-5">{children}</div>
      </div>
    </dialog>
  )
}

type DialogFooterProps = {
  error: string | null
  busy: boolean
  submitLabel: string
  cancelLabel?: string
  danger?: boolean
  onCancel: () => void
  /** Without it the button submits the surrounding form. */
  onSubmit?: () => void
}

/** The error line and buttons that end every dialog which sends something. */
export function DialogFooter({ error, busy, submitLabel, cancelLabel = 'Cancel', danger, onCancel, onSubmit }: DialogFooterProps) {
  return (
    <>
      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={onCancel}>{cancelLabel}</Button>
        <Button type={onSubmit ? 'button' : 'submit'} variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onSubmit}>
          {submitLabel}
        </Button>
      </div>
    </>
  )
}
