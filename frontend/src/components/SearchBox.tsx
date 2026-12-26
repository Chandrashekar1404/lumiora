import { useEffect, useEffectEvent, useState } from 'react'
import { Input } from './ui'

const PAUSE_MS = 300

type SearchBoxProps = { label: string; placeholder?: string; value: string; onChange: (value: string) => void }

/** A search field that reports what was typed after a short pause, and follows `value` when it changes elsewhere. */
export function SearchBox({ label, placeholder, value, onChange }: SearchBoxProps) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    if (value !== text.trim()) setText(value)
  }

  // An effect event, so a filter changed during the pause is not undone by an older `onChange`.
  const report = useEffectEvent(() => onChange(text.trim()))
  useEffect(() => {
    if (text.trim() === value) return
    const timer = setTimeout(report, PAUSE_MS)
    return () => clearTimeout(timer)
  }, [text, value])

  return (
    <Input type="search" label={label} hideLabel placeholder={placeholder} maxLength={100} value={text} onChange={e => setText(e.target.value)} />
  )
}
