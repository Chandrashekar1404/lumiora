import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useSubmit } from './useSubmit'

type Values = Record<string, string>
export type FormErrors<V> = Partial<Record<keyof V, string>>

/** What `field()` returns: spread it onto an Input, Select or Textarea. */
export type FieldProps = {
  name: string
  value: string
  error: string | undefined
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void
}

type FormOptions<V extends Values> = {
  initial: V
  /** Problems by field, checked before anything is sent. */
  validate: (values: V) => FormErrors<V>
  send: (values: V) => Promise<unknown>
  onDone: (values: V) => void
  /** Fields where spaces at the ends count, such as passwords. */
  untrimmed?: (keyof V)[]
}

/** Text fields of a form in a dialog: their values, checks and errors, with focus on the first problem. */
export function useForm<V extends Values>({ initial, validate, send, onDone, untrimmed = [] }: FormOptions<V>) {
  const ref = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState(initial)
  const [problems, setProblems] = useState<FormErrors<V>>({})
  const trimmed = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, untrimmed.includes(k) ? v : v.trim()]),
  ) as V
  const { submit, busy, fieldErrors, formError } = useSubmit(() => send(trimmed), () => onDone(trimmed))

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [problems, fieldErrors])

  const set = (name: keyof V & string, value: string) => setValues(prev => ({ ...prev, [name]: value }))

  return {
    values,
    set,
    busy,
    formError,
    formProps: {
      ref,
      noValidate: true,
      onSubmit: (event: FormEvent) => {
        event.preventDefault()
        const found = validate(trimmed)
        setProblems(found)
        if (!Object.values(found).some(Boolean)) void submit()
      },
    },
    field: (name: keyof V & string): FieldProps => ({
      name,
      value: values[name],
      error: problems[name] ?? fieldErrors[name],
      onChange: e => set(name, e.target.value),
    }),
  }
}
