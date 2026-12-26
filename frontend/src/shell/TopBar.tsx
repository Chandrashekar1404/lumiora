import { Bell, CircleUser, LogOut, Menu } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { CurrentUser } from '../api/types'
import { roleHome, roleLabel } from '../auth/roles'
import { initials } from '../lib/format'

const iconButton =
  'relative inline-flex size-10 items-center justify-center rounded-md text-ink-muted transition-colors duration-150 ease-out-soft hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

type TopBarProps = {
  user: CurrentUser
  unread: number
  onOpenMenu: () => void
  onSignOut: () => void
}

export function TopBar({ user, unread, onOpenMenu, onSignOut }: TopBarProps) {
  return (
    <div className="flex h-11 items-center gap-2">
      <button type="button" aria-label="Open menu" onClick={onOpenMenu} className={`${iconButton} -ml-2 lg:hidden`}>
        <Menu aria-hidden className="size-5" />
      </button>
      <div className="flex-1" />
      <Link
        to={`${roleHome(user.role)}/notifications`}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
        className={iconButton}
      >
        <Bell aria-hidden className="size-[18px]" strokeWidth={1.75} />
        {unread > 0 && <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-accent ring-2 ring-canvas" />}
      </Link>
      <AccountMenu user={user} onSignOut={onSignOut} />
    </div>
  )
}

function AccountMenu({ user, onSignOut }: { user: CurrentUser; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  const subtitle = [roleLabel(user.role), user.organizationName].filter(Boolean).join(' · ')

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        className="flex min-w-0 items-center gap-2.5 rounded-md py-1 pr-2 pl-1 text-left transition-colors duration-150 ease-out-soft hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-medium text-ink">
          {initials(user.firstName, user.lastName)}
        </span>
        <span className="hidden min-w-0 max-w-56 sm:block">
          <span className="block truncate text-sm font-medium text-ink">{user.fullName}</span>
          <span className="block truncate text-xs text-ink-muted">{subtitle}</span>
        </span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-2 w-48 rounded-lg border border-line bg-surface p-1 shadow-sm">
          <Link
            to={`${roleHome(user.role)}/profile`}
            role="menuitem"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-ink hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <CircleUser aria-hidden className="size-4 text-ink-muted" />
            Your profile
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              onSignOut()
            }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-ink hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <LogOut aria-hidden className="size-4 text-ink-muted" />
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
