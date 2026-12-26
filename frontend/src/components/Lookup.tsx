import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { cn } from '../lib/cn'
import { Input } from './ui'

const PAUSE_MS = 300
const MAX_SHOWN = 8

export type LookupOption = { value: string; label: string; detail?: string; disabled?: boolean }
export type LookupResult<T extends LookupOption> = { options: T[]; total: number }

type LookupProps<T extends LookupOption> = {
  label: string
  placeholder?: string
  hint?: string
  error?: string
  hideLabel?: boolean
  selected: T | null
  /** Called with null as soon as the text no longer names the choice. */
  onSelect: (option: T | null) => void
  /** Identifies this list in the query cache; the search text is added to it. */
  queryKey: readonly unknown[]
  load: (search: string, signal: AbortSignal) => Promise<LookupResult<T>>
}

/** Finds one record by typing, for lists too long for a select. */
export function Lookup<T extends LookupOption>({ selected, onSelect, queryKey, load, ...input }: LookupProps<T>) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [active, setActive] = useState(0)

  const wanted = selected ? '' : text.trim()
  useEffect(() => {
    if (wanted === search) return
    const timer = setTimeout(() => {
      setSearch(wanted)
      setActive(0)
    }, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [wanted, search])

  const result = useQuery({ queryKey: [...queryKey, 'lookup', search], queryFn: ({ signal }) => load(search, signal), enabled: open })
  // Until the results belong to what is typed, there is nothing to pick.
  const data = wanted === search ? result.data : undefined
  const shown = data?.options.slice(0, MAX_SHOWN) ?? []
  const pickable = shown.filter(o => !o.disabled)
  const current = pickable[Math.min(active, pickable.length - 1)]
  const optionId = (option: T) => `${listId}-${option.value}`

  function message(): string | null {
    if (wanted === search && result.isError) return "Couldn't load the list. Change the text to try again."
    if (!data) return 'Searching…'
    if (shown.length === 0) return 'Nothing matches'
    return data.total > shown.length ? `${data.total - shown.length} more. Keep typing to narrow the list.` : null
  }

  function pick(option: T) {
    onSelect(option)
    setText('')
    setOpen(false)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) setOpen(true)
      else if (pickable.length > 0) setActive(a => (Math.min(a, pickable.length - 1) + (event.key === 'ArrowDown' ? 1 : -1) + pickable.length) % pickable.length)
    } else if (open && event.key === 'Enter') {
      event.preventDefault()
      if (current) pick(current)
    } else if (open && event.key === 'Escape') {
      // Otherwise the dialog around it would close too.
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Input
        {...input}
        role="combobox"
        autoComplete="off"
        maxLength={100}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={open && current ? optionId(current) : undefined}
        value={selected ? selected.label : text}
        onChange={e => {
          if (selected) onSelect(null)
          setText(e.target.value)
          setOpen(true)
        }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {open && (
        // Part of the page's flow, not floating: a dialog scrolls and would cut a floating list off.
        <div className="rounded-md border border-line bg-surface py-1">
          <ul id={listId} role="listbox" aria-label={input.label}>
            {shown.map(option => (
              <li
                key={option.value}
                id={optionId(option)}
                role="option"
                aria-selected={option === current}
                aria-disabled={option.disabled || undefined}
                // Keeps the focus, and with it the list, until the click arrives.
                onMouseDown={e => e.preventDefault()}
                onClick={() => !option.disabled && pick(option)}
                className={cn(
                  'px-3 py-2 text-sm wrap-break-word',
                  option.disabled ? 'cursor-not-allowed text-ink-muted' : 'cursor-pointer text-ink hover:bg-canvas',
                  option === current && 'bg-canvas',
                )}
              >
                <div>{option.label}</div>
                {option.detail && <div className="text-xs text-ink-muted">{option.detail}</div>}
              </li>
            ))}
          </ul>
          <p role="status" className="px-3 py-1.5 text-xs text-ink-muted empty:hidden">{message()}</p>
        </div>
      )}
    </div>
  )
}
