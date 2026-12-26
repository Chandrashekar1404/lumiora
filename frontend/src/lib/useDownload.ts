import { useRef, useState } from 'react'
import { ApiError } from '../api/client'

/** Runs file downloads one at a time and keeps the message of the last one that failed. */
export function useDownload() {
  // A ref, because a second click can arrive before `busy` has rendered.
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(load: () => Promise<void>): Promise<void> {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError(null)
    try {
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't download the file. Try again.")
    } finally {
      running.current = false
      setBusy(false)
    }
  }

  return { run, busy, error }
}
