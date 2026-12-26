import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'
import { useMyDashboard, useNavCounts } from '../api/dashboard'
import { useAuth } from '../auth/authContext'
import { useActivityPing } from '../lib/useActivityPing'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

/** Layout route for every role's pages: sidebar (a drawer on small screens), top bar, then the page. */
export function AppShell() {
  const { user, logout } = useAuth()
  // RequireRole sits above this route, so there is always a user here.
  const role = user!.role
  const counts = useNavCounts(role)
  useActivityPing(role === 'COUNSELOR')
  const unread = useMyDashboard().data?.unreadNotifications ?? 0
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-surface lg:block">
        <Sidebar role={role} counts={counts} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div aria-hidden className="shell-fade absolute inset-0 bg-ink/30" onClick={() => setDrawerOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label="Menu" className="shell-drawer absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface shadow-lg">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-5 right-3 inline-flex size-9 items-center justify-center rounded-md text-ink-muted hover:bg-canvas"
            >
              <X aria-hidden className="size-5" />
            </button>
            <Sidebar role={role} counts={counts} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="mx-auto max-w-296 px-4 pt-5 pb-10 sm:px-8">
        <TopBar user={user!} unread={unread} onOpenMenu={() => setDrawerOpen(true)} onSignOut={() => void logout()} />
        <main className="mt-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
