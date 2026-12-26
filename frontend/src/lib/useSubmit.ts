import { useRef, useState } from 'react'
import { ApiError } from '../api/client'

/** Runs a form's request once at a time and sorts its failure into field errors and a message for the form. */
export function useSubmit(action: () => Promise<unknown>, onDone: () => void) {
  // A ref, because a second click can arrive before `busy` has rendered.
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)

  async function submit(): Promise<void> {
    if (running.current) return
    running.current = true
    setBusy(true)
    setFieldErrors({})
    setFormError(null)
    try {
      await action()
      onDone()
    } catch (err) {
      const fields = err instanceof ApiError ? err.errors : undefined
      if (fields && Object.keys(fields).length > 0) setFieldErrors(fields)
      else setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return { submit, busy, fieldErrors, formError }
}
