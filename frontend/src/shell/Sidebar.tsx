import { NavLink } from 'react-router'
import type { Role } from '../api/types'
import { roleHome } from '../auth/roles'
import { Logo } from '../components/Logo'
import { cn } from '../lib/cn'
import { navFor, type NavCountKey } from './nav'

type SidebarProps = {
  role: Role
  counts: Partial<Record<NavCountKey, number>>
  /** Called when an entry is picked, so the phone drawer can close. */
  onNavigate?: () => void
}

export function Sidebar({ role, counts, onNavigate }: SidebarProps) {
  const home = roleHome(role)
  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 pt-6 pb-4">
      <div className="px-2">
        <Logo />
      </div>
      <nav aria-label="Main" className="mt-4 flex flex-col">
        {navFor(role).map((group, i) => (
          <div key={group.label ?? i} className="flex flex-col gap-1">
            {group.label && <p className="px-3 pt-5 pb-2 text-xs font-medium text-ink-muted">{group.label}</p>}
            {group.items.map(({ label, path, icon: Icon, count }) => {
              const n = count ? counts[count] : undefined
              return (
                <NavLink
                  key={path}
                  to={path ? `${home}/${path}` : home}
                  end={!path}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'group flex h-[38px] items-center gap-2.5 rounded-md px-3 text-sm',
                      'transition-colors duration-150 ease-out-soft',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                      isActive ? 'bg-canvas font-medium text-ink' : 'text-ink-muted hover:bg-canvas hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon aria-hidden className={cn('size-[18px] shrink-0', isActive && 'text-accent')} strokeWidth={1.75} />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {n ? <span className="shrink-0 text-xs tabular-nums text-ink-muted">{n}</span> : null}
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        ))}
      </nav>
    </div>
  )
}
