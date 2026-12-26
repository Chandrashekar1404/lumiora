import { useState } from 'react'
import { useOrganizations } from '../../api/organizations'
import type { Role, User } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { createUser, updateUser } from '../../api/users'
import { useAuth } from '../../auth/authContext'
import { roleLabel, ROLES } from '../../auth/roles'
import { PasswordInput } from '../../components/PasswordInput'
import { Dialog, DialogFooter, Input, Select, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { emailProblem, phoneProblem } from '../../lib/contactRules'
import { isValidPassword, PASSWORD_RULE } from '../../lib/password'
import { useForm } from '../../lib/useForm'

/** The roles the form may offer: only super admins create super admins, and nobody moves in or out of that role. */
function rolesFor(isSuperAdmin: boolean, user?: User): Role[] {
  if (user?.role === 'SUPER_ADMIN') return ['SUPER_ADMIN']
  return ROLES.filter(r => r !== 'SUPER_ADMIN' || (isSuperAdmin && !user))
}

/** Adds a user, or edits `user`. */
export function UserFormDialog({ user, onClose }: { user?: User; onClose: () => void }) {
  const isSuperAdmin = useAuth().user!.role === 'SUPER_ADMIN'
  const organizations = useOrganizations(isSuperAdmin && !user)
  const invalidateAll = useInvalidateAll()
  const toast = useToast()
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true)

  const initial = {
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    phone: user?.phone ?? '',
    role: user?.role ?? '',
    organizationId: '',
    password: '',
  }
  const needsOrganization = (role: string) => isSuperAdmin && !user && role !== 'SUPER_ADMIN'

  const form = useForm({
    initial,
    untrimmed: ['password'],
    validate: v => ({
      firstName: v.firstName ? undefined : 'First name is required',
      email: v.email ? emailProblem(v.email) : 'Email is required',
      // An account that never had a phone number may stay without one.
      phone: user && !user.phone && !v.phone ? undefined : phoneProblem(v.phone),
      role: v.role ? undefined : 'Role is required',
      organizationId: needsOrganization(v.role) && !v.organizationId ? 'Organization is required' : undefined,
      password: user || isValidPassword(v.password) ? undefined : PASSWORD_RULE,
    }),
    send: async ({ organizationId, password, ...person }) => {
      if (!user) {
        return createUser({
          ...person,
          lastName: person.lastName || undefined,
          password,
          sendWelcomeEmail,
          organizationId: needsOrganization(person.role) ? Number(organizationId) : undefined,
        })
      }
      const { firstName, lastName, email, phone, role } = initial
      const changes = changedFields({ firstName, lastName, email, phone, role }, person)
      if (Object.keys(changes).length > 0) return updateUser(user.id, changes)
    },
    onDone: v => {
      const name = `${v.firstName} ${v.lastName}`.trim()
      toast(user ? `Saved changes to ${name}` : `Added ${name}`)
      void invalidateAll()
      onClose()
    },
  })
  const signsOut = user && (form.values.email.trim() !== initial.email || form.values.role !== initial.role)

  return (
    <Dialog title={user ? `Edit ${user.fullName}` : 'Add user'} busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" maxLength={100} autoComplete="off" {...form.field('firstName')} />
          <Input label="Last name" maxLength={100} autoComplete="off" {...form.field('lastName')} />
        </div>
        <Input label="Email" type="email" maxLength={100} autoComplete="off" {...form.field('email')} />
        <Input label="Phone" type="tel" maxLength={16} autoComplete="off" {...form.field('phone')} />
        <Select
          label="Role"
          placeholder={user ? undefined : 'Choose a role'}
          options={rolesFor(isSuperAdmin, user).map(r => ({ value: r, label: roleLabel(r) }))}
          disabled={user?.role === 'SUPER_ADMIN'}
          {...form.field('role')}
        />
        {needsOrganization(form.values.role) && (
          <Select
            label="Organization"
            placeholder="Choose an organization"
            options={(organizations.data ?? []).filter(o => o.active).map(o => ({ value: String(o.id), label: o.name }))}
            hint={organizations.isError ? "Couldn't load the organizations. Close this and try again." : undefined}
            {...form.field('organizationId')}
          />
        )}
        {!user && (
          <>
            <PasswordInput label="Initial password" maxLength={100} hint={PASSWORD_RULE} {...form.field('password')} />
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" className="size-4 accent-accent" checked={sendWelcomeEmail} onChange={e => setSendWelcomeEmail(e.target.checked)} />
              Send a welcome email
            </label>
          </>
        )}
        {signsOut && <p className="text-sm text-ink-muted">They'll be signed out and need to sign in again.</p>}
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={user ? 'Save changes' : 'Add user'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
