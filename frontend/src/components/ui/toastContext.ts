import { createContext, useContext } from 'react'

export const ToastContext = createContext<((message: string) => void) | null>(null)

/** Shows a short message after something succeeded. Errors belong next to what failed, not here. */
export function useToast(): (message: string) => void {
  const toast = useContext(ToastContext)
  if (!toast) throw new Error('useToast must be used inside <ToastProvider>')
  return toast
}
