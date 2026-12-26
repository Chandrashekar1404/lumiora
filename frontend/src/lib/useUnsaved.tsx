import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ConfirmDialog } from '../components/ui'

/**
 * Protects typed work that is not saved yet. `ask` runs `go` at once, or first asks when there is something to lose.
 * Links in the app ask too, and closing or reloading the tab shows the browser's own question.
 * The browser's Back button is not covered: the router in use cannot hold it.
 */
export function useUnsaved(dirty: boolean): { ask: (go: () => void) => void; dialog: ReactNode } {
  const navigate = useNavigate()
  const [waiting, setWaiting] = useState<{ go: () => void } | null>(null)

  useEffect(() => {
    if (!dirty) return
    const onLeave = (event: BeforeUnloadEvent) => event.preventDefault()
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || link.target || link.origin !== window.location.origin) return
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      // Before the router sees the click.
      event.preventDefault()
      event.stopPropagation()
      setWaiting({ go: () => void navigate(link.pathname + link.search) })
    }
    window.addEventListener('beforeunload', onLeave)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onLeave)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty, navigate])

  return {
    ask: go => (dirty ? setWaiting({ go }) : go()),
    dialog: waiting && (
      <ConfirmDialog
        title="Discard unsaved marks?"
        description="What you entered on this page has not been saved."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        danger
        onConfirm={async () => waiting.go()}
        onClose={() => setWaiting(null)}
      />
    ),
  }
}
