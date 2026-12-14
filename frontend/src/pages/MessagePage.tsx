import type { ReactNode } from 'react'

/** Centred title + text + action, for not-found and no-access pages. */
export function MessagePage({ title, description, action }: { title: string; description: string; action: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-2xl text-ink">{title}</h1>
        <p className="mt-2 text-sm text-ink-muted">{description}</p>
        <div className="mt-6">{action}</div>
      </div>
    </main>
  )
}
