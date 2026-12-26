import { createOrganization, updateOrganization } from '../../api/organizations'
import type { Organization } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { Dialog, DialogFooter, Input, useToast } from '../../components/ui'
import { emailProblem } from '../../lib/contactRules'
import { useForm } from '../../lib/useForm'

const FIELDS = ['name', 'code', 'email', 'phone', 'address'] as const

/** Adds an organization, or edits `organization`. */
export function OrganizationFormDialog({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const initial = {
    name: organization?.name ?? '',
    code: organization?.code ?? '',
    email: organization?.email ?? '',
    phone: organization?.phone ?? '',
    address: organization?.address ?? '',
  }

  const form = useForm({
    initial,
    validate: v => ({
      name: v.name ? undefined : 'Organization name is required',
      code: /^[A-Za-z0-9_-]{2,50}$/.test(v.code) ? undefined : "Code must be 2-50 letters, digits, '-' or '_'",
      email: v.email ? emailProblem(v.email) : undefined,
    }),
    send: async v => {
      // The backend stores codes in capitals.
      const values = { ...v, code: v.code.toUpperCase() }
      if (!organization) {
        const { name, code, email, phone, address } = values
        return createOrganization({ name, code, email: email || undefined, phone: phone || undefined, address: address || undefined })
      }
      const changes = Object.fromEntries(FIELDS.filter(k => values[k] !== initial[k]).map(k => [k, values[k]]))
      if (Object.keys(changes).length > 0) return updateOrganization(organization.id, changes)
    },
    onDone: v => {
      toast(organization ? `Saved changes to ${v.name}` : `Added ${v.name}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog title={organization ? `Edit ${organization.name}` : 'Add organization'} busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Input label="Name" maxLength={150} autoComplete="off" {...form.field('name')} />
        <Input label="Code" maxLength={50} autoComplete="off" className="font-mono uppercase" hint="A short name used in records, such as LUM-HYD" {...form.field('code')} />
        <Input label="Email" type="email" maxLength={255} autoComplete="off" {...form.field('email')} />
        <Input label="Phone" type="tel" maxLength={20} autoComplete="off" {...form.field('phone')} />
        <Input label="Address" maxLength={255} autoComplete="off" {...form.field('address')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={organization ? 'Save changes' : 'Add organization'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
