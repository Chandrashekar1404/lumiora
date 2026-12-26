import { ApiError } from '../../api/client'
import { changePassword, updateMe } from '../../api/profile'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { roleLabel } from '../../auth/roles'
import { PageHeader } from '../../components/PageHeader'
import { PasswordInput } from '../../components/PasswordInput'
import { Button, Card, Input, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { phoneProblem } from '../../lib/contactRules'
import { isValidPassword, PASSWORD_RULE } from '../../lib/password'
import { useForm } from '../../lib/useForm'

/** One's own account, for every role. */
export function ProfilePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Your profile" />
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <DetailsCard />
        <PasswordCard />
      </div>
    </div>
  )
}

function DetailsCard() {
  const { user: signedIn, updateUser } = useAuth()
  const user = signedIn!
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const saved = { firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '' }
  const form = useForm({
    initial: saved,
    validate: v => ({
      firstName: v.firstName ? undefined : 'First name is required',
      phone: v.phone ? phoneProblem(v.phone) : saved.phone ? 'A phone number can be changed but not removed' : undefined,
    }),
    send: async v => {
      const changes = changedFields(saved, v)
      if (Object.keys(changes).length > 0) updateUser(await updateMe(changes))
    },
    onDone: () => {
      toast('Saved your details')
      void invalidateAll()
    },
  })

  const fixed = [
    ['Email', user.email],
    ['Role', roleLabel(user.role)],
    ['Organization', user.organizationName],
  ].filter(([, value]) => value)

  return (
    <Card title="Your details">
      <form {...form.formProps} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" maxLength={100} autoComplete="given-name" {...form.field('firstName')} />
          <Input label="Last name" maxLength={100} autoComplete="family-name" {...form.field('lastName')} />
        </div>
        <Input label="Phone" type="tel" maxLength={16} autoComplete="tel" {...form.field('phone')} />
        <dl className="flex flex-col gap-3 border-t border-line pt-4 text-sm">
          {fixed.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className="mt-0.5 wrap-anywhere text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-ink-muted">{user.role === 'SUPER_ADMIN' ? 'Ask another super admin to change these.' : 'Ask an admin to change these.'}</p>
        {form.formError && <p role="alert" className="text-sm text-danger">{form.formError}</p>}
        <div>
          <Button type="submit" loading={form.busy}>Save changes</Button>
        </div>
      </form>
    </Card>
  )
}

const empty = { currentPassword: '', newPassword: '', repeat: '' }

/** The backend names no field for these refusals. */
function onField(err: unknown): unknown {
  if (!(err instanceof ApiError) || err.status !== 400 || err.errors) return err
  if (err.message.startsWith('Current password')) return new ApiError(400, err.message, { currentPassword: err.message })
  if (err.message.startsWith('New password')) return new ApiError(400, err.message, { newPassword: err.message })
  return err
}

function PasswordCard() {
  const { replaceSession } = useAuth()
  const toast = useToast()

  const form = useForm({
    initial: empty,
    untrimmed: ['currentPassword', 'newPassword', 'repeat'],
    validate: v => ({
      currentPassword: v.currentPassword ? undefined : 'Current password is required',
      newPassword: isValidPassword(v.newPassword) ? undefined : PASSWORD_RULE,
      repeat: v.repeat === v.newPassword ? undefined : "The passwords don't match",
    }),
    send: async v => {
      try {
        replaceSession(await changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword }))
      } catch (err) {
        throw onField(err)
      }
    },
    onDone: () => {
      form.set('currentPassword', '')
      form.set('newPassword', '')
      form.set('repeat', '')
      toast('Password changed. Other devices have been signed out.')
    },
  })

  return (
    <Card title="Password">
      <form {...form.formProps} className="flex flex-col gap-4">
        <PasswordInput label="Current password" maxLength={100} {...form.field('currentPassword')} autoComplete="current-password" />
        <PasswordInput label="New password" maxLength={100} hint={PASSWORD_RULE} {...form.field('newPassword')} />
        <PasswordInput label="Repeat new password" maxLength={100} {...form.field('repeat')} />
        {form.formError && <p role="alert" className="text-sm text-danger">{form.formError}</p>}
        <div>
          <Button type="submit" loading={form.busy}>Change password</Button>
        </div>
      </form>
    </Card>
  )
}
