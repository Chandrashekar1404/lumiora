import { ChevronDown } from 'lucide-react'
import { useId, type SelectHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export type SelectOption = { value: string; label: string }

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string
  options: SelectOption[]
  /** The entry for "nothing chosen" (value ''). */
  placeholder?: string
  hint?: string
  error?: string
  /** For filter bars: the label is read out but not drawn. */
  hideLabel?: boolean
}

export function Select({ label, options, placeholder, hint, error, hideLabel, id, className, ...rest }: SelectProps) {
  const autoId = useId()
  const selectId = id ?? autoId
  const message = error ?? hint
  const messageId = message ? `${selectId}-message` : undefined

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-ink'}>{label}</label>
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className={cn(
            'h-10 w-full appearance-none truncate rounded-md border bg-surface pr-9 pl-3 text-sm text-ink',
            'transition-colors duration-150 ease-out-soft',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent',
            'disabled:cursor-not-allowed disabled:bg-canvas',
            error ? 'border-danger' : 'border-line',
            className,
          )}
          {...rest}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-3 right-3 size-4 text-ink-muted" />
      </div>
      {message && <p id={messageId} className={cn('text-xs', error ? 'text-danger' : 'text-ink-muted')}>{message}</p>}
    </div>
  )
}
