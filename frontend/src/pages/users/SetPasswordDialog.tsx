import type { User } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { setUserPassword } from '../../api/users'
import { PasswordInput } from '../../components/PasswordInput'
import { Dialog, DialogFooter, useToast } from '../../components/ui'
import { isValidPassword, PASSWORD_RULE } from '../../lib/password'
import { useForm } from '../../lib/useForm'

export function SetPasswordDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const form = useForm({
    initial: { newPassword: '', confirm: '' },
    untrimmed: ['newPassword', 'confirm'],
    validate: v => ({
      newPassword: isValidPassword(v.newPassword) ? undefined : PASSWORD_RULE,
      confirm: v.confirm === v.newPassword ? undefined : "Passwords don't match",
    }),
    send: v => setUserPassword(user.id, v.newPassword),
    onDone: () => {
      toast(`Set a new password for ${user.fullName}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title="Set a new password"
      description={`${user.fullName} will be signed out. Give them the new password yourself: Lumiora doesn't send it.`}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <PasswordInput label="New password" maxLength={100} hint={PASSWORD_RULE} {...form.field('newPassword')} />
        <PasswordInput label="Confirm new password" maxLength={100} {...form.field('confirm')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel="Set password" onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
