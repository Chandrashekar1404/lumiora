import { Pencil } from 'lucide-react'
import { useState } from 'react'
import type { User } from '../../api/types'
import { IconButton } from '../../components/IconButton'
import { UserFormDialog } from './UserFormDialog'

/** What can be done with one user. Your own account is not managed here: the backend refuses most of it. */
export function UserActions({ user, isSelf }: { user: User; isSelf: boolean }) {
  const [open, setOpen] = useState<'edit' | null>(null)
  const close = () => setOpen(null)
  if (isSelf) return <span className="text-ink-muted">You</span>

  return (
    <>
      <IconButton label={`Edit ${user.fullName}`} icon={Pencil} onClick={() => setOpen('edit')} />
      {open === 'edit' && <UserFormDialog user={user} onClose={close} />}
    </>
  )
}
