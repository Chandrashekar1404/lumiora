import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { cn } from '../../lib/cn'

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string
  /** For filter bars: the label is read out but not drawn. */
  hideLabel?: boolean
  /** A small control shown inside the right edge, e.g. a show-password button. */
  trailing?: ReactNode
  ref?: Ref<HTMLInputElement>
}

export function Input({ label, hint, error, hideLabel, trailing, id, className, ...rest }: InputProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const message = error ?? hint
  const messageId = message ? `${inputId}-message` : undefined

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-ink'}>
        {label}
      </label>
      <div className="relative">
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageId}
        className={cn(
          'h-10 w-full rounded-md border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted',
          'transition-colors duration-150 ease-out-soft',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent',
          'disabled:cursor-not-allowed disabled:bg-canvas',
          error ? 'border-danger' : 'border-line',
          trailing && 'pr-10',
          className,
        )}
        {...rest}
      />
      {trailing && <div className="absolute inset-y-0 right-0 flex items-center pr-1">{trailing}</div>}
      </div>
      {message && (
        <p id={messageId} className={cn('text-xs', error ? 'text-danger' : 'text-ink-muted')}>
          {message}
        </p>
      )}
    </div>
  )
}
