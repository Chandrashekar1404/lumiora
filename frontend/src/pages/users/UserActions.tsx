import { Ellipsis, KeyRound, LockOpen, Mail, Pencil, UserCheck, UserX, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { User } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { activateUser, deactivateUser, sendPasswordReset, unlockUser } from '../../api/users'
import { IconButton } from '../../components/IconButton'
import { ConfirmDialog, Dialog, useToast } from '../../components/ui'
import { cn } from '../../lib/cn'
import { SetPasswordDialog } from './SetPasswordDialog'
import { UserFormDialog } from './UserFormDialog'

type ConfirmAction = {
  label: string
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  run: (id: number) => Promise<void>
  done: string
}
type ActionKey = 'unlock' | 'reset' | 'deactivate' | 'activate'

const confirmActions = (name: string, email: string): Record<ActionKey, ConfirmAction> => ({
  unlock: {
    label: 'Unlock',
    title: `Unlock ${name}?`,
    description: 'They can try to sign in again right away.',
    confirmLabel: 'Unlock',
    run: unlockUser,
    done: `Unlocked ${name}`,
  },
  reset: {
    label: 'Send password reset email',
    title: 'Send a password reset email?',
    description: `A link to choose a new password goes to ${email}. It arrives only if this server is set up to send email.`,
    confirmLabel: 'Send email',
    run: sendPasswordReset,
    done: `Password reset email requested for ${name}`,
  },
  activate: {
    label: 'Activate',
    title: `Activate ${name}?`,
    description: 'They can sign in again with their existing password.',
    confirmLabel: 'Activate',
    run: activateUser,
    done: `Activated ${name}`,
  },
  deactivate: {
    label: 'Deactivate',
    title: `Deactivate ${name}?`,
    description: `${name} will be signed out and can't sign in until you activate the account again. Their records are kept.`,
    confirmLabel: 'Deactivate',
    danger: true,
    run: deactivateUser,
    done: `Deactivated ${name}`,
  },
})

type MenuItem = { key: ActionKey | 'password'; icon: LucideIcon }

function menuFor(user: User): MenuItem[] {
  return [
    ...(user.locked || user.status === 'LOCKED' ? [{ key: 'unlock', icon: LockOpen } as const] : []),
    ...(user.status === 'ACTIVE' ? [{ key: 'reset', icon: Mail } as const] : []),
    { key: 'password', icon: KeyRound },
    user.status === 'INACTIVE' ? { key: 'activate', icon: UserCheck } : { key: 'deactivate', icon: UserX },
  ]
}

/** What can be done with one user. Your own account is not managed here: the backend refuses most of it. */
export function UserActions({ user, isSelf }: { user: User; isSelf: boolean }) {
  const [open, setOpen] = useState<'edit' | 'menu' | MenuItem['key'] | null>(null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const close = () => setOpen(null)
  if (isSelf) return <span className="text-ink-muted">You</span>

  const actions = confirmActions(user.fullName, user.email)
  const confirm = open && open in actions ? actions[open as ActionKey] : null

  return (
    <>
      <IconButton label={`Edit ${user.fullName}`} icon={Pencil} onClick={() => setOpen('edit')} />
      <IconButton label={`More actions for ${user.fullName}`} icon={Ellipsis} onClick={() => setOpen('menu')} />

      {open === 'edit' && <UserFormDialog user={user} onClose={close} />}
      {open === 'password' && <SetPasswordDialog user={user} onClose={close} />}
      {/* A dialog, not a dropdown: the table scrolls sideways and would cut a dropdown off. */}
      {open === 'menu' && (
        <Dialog title={user.fullName} description={user.email} onClose={close}>
          <ul className="-mx-2 flex flex-col">
            {menuFor(user).map(({ key, icon: Icon }) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => setOpen(key)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md px-2 py-2.5 text-left text-sm hover:bg-canvas',
                    'focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none',
                    key === 'deactivate' ? 'text-danger' : 'text-ink',
                  )}
                >
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {key === 'password' ? 'Set a new password' : actions[key].label}
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger}
          onConfirm={async () => {
            await confirm.run(user.id)
            toast(confirm.done)
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
    </>
  )
}
