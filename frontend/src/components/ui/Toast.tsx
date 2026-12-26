import { CircleCheck } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { ToastContext } from './toastContext'

const VISIBLE_MS = 5000

export function ToastProvider({ children }: { children: ReactNode }) {
  // An object, so the same message twice in a row restarts the clock.
  const [toast, setToast] = useState<{ message: string } | null>(null)
  const [show] = useState(() => (message: string) => setToast({ message }))

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Always on the page: screen readers only announce changes to a region they already know. */}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-40 flex justify-end">
        {toast && (
          <p className="shell-fade flex max-w-sm items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-ink shadow-lg">
            <CircleCheck aria-hidden className="size-4 shrink-0 text-success" />
            <span className="min-w-0 wrap-break-word">{toast.message}</span>
          </p>
        )}
      </div>
    </ToastContext.Provider>
  )
}
