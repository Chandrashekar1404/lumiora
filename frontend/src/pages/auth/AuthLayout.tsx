import type { ReactNode } from 'react'
import { Badge } from '../../components/ui'

/** Flat logo mark: an ember square with the initial, then the wordmark. */
function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className="flex size-8 items-center justify-center rounded-md bg-accent text-sm font-semibold text-white">L</span>
      <span className="text-lg font-medium text-ink">Lumiora</span>
    </div>
  )
}

/** The floating tilted cards from the approved Login design. Decorative only. */
function FloatingCards() {
  return (
    <div aria-hidden className="relative h-[420px] w-[420px]">
      <div className="auth-float absolute left-4 top-6 w-64 -rotate-6 rounded-lg border border-line bg-surface p-5 shadow-sm [animation-delay:0ms]">
        <p className="text-sm text-ink-muted">Collected this month</p>
        <p className="mt-2 text-2xl font-medium text-ink">₹4,20,000</p>
        <p className="mt-1 text-sm font-medium text-success">+12%</p>
      </div>
      <div className="auth-float absolute right-0 top-40 w-60 rotate-3 rounded-lg border border-line bg-surface p-5 shadow-sm [animation-delay:120ms]">
        <p className="text-sm text-ink-muted">Fee receipt</p>
        <p className="mt-2 font-mono text-sm text-ink">RCP-2026-000123</p>
        <div className="mt-3"><Badge status="success">Paid</Badge></div>
      </div>
      <div className="auth-float absolute bottom-4 left-16 w-56 -rotate-2 rounded-lg border border-line bg-surface p-5 shadow-sm [animation-delay:240ms]">
        <p className="text-sm text-ink-muted">Attendance today</p>
        <p className="mt-2 text-2xl font-medium text-ink">92%</p>
        <div className="mt-3 h-1.5 rounded-full bg-canvas">
          <div className="h-1.5 w-[92%] rounded-full bg-accent" />
        </div>
      </div>
    </div>
  )
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </main>
      <div className="hidden items-center justify-center border-l border-line bg-surface lg:flex">
        <FloatingCards />
      </div>
    </div>
  )
}
