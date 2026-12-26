import { useId, type TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string }

export function Textarea({ label, hint, error, id, className, rows = 3, ...rest }: TextareaProps) {
  const autoId = useId()
  const fieldId = id ?? autoId
  const message = error ?? hint
  const messageId = message ? `${fieldId}-message` : undefined
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium text-ink">{label}</label>
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageId}
        className={cn(
          'w-full resize-y rounded-md border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted',
          'focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
          error ? 'border-danger' : 'border-line',
          className,
        )}
        {...rest}
      />
      {message && <p id={messageId} className={cn('text-xs', error ? 'text-danger' : 'text-ink-muted')}>{message}</p>}
    </div>
  )
}
