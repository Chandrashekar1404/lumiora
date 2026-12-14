import { Button } from '../components/ui'
import { useAuth } from '../auth/authContext'

/** Placeholder dashboard per role until the app shell lands in step 3. */
export function RoleHomePage({ title }: { title: string }) {
  const { user, logout } = useAuth()
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl text-ink">{title}</h1>
          {user && (
            <p className="mt-1 truncate text-sm text-ink-muted">
              {[user.fullName, user.organizationName].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        <Button variant="secondary" onClick={() => void logout()}>Sign out</Button>
      </header>
    </main>
  )
}
