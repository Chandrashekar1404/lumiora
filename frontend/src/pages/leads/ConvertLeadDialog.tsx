import { useState } from 'react'
import { convertLead, updateLead } from '../../api/leads'
import type { Lead } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { BatchTermsFields } from '../../components/BatchTermsFields'
import { PasswordInput } from '../../components/PasswordInput'
import { Dialog, DialogFooter, Input, useToast } from '../../components/ui'
import { emailProblem } from '../../lib/contactRules'
import { isValidPassword, PASSWORD_RULE } from '../../lib/password'
import { noTerms, useBatchTerms } from '../../lib/useBatchTerms'
import { useForm } from '../../lib/useForm'
import { leadName } from './leadLabels'

type ConvertLeadDialogProps = { lead: Lead; onClose: () => void }

/** Turns a lead into a student. Without an email there can be no account, so that is asked for first. */
export function ConvertLeadDialog({ lead, onClose }: ConvertLeadDialogProps) {
  const [email, setEmail] = useState(lead.email)
  return email ? <ConvertForm lead={lead} email={email} onClose={onClose} /> : <EmailForm lead={lead} onSaved={setEmail} onClose={onClose} />
}

function EmailForm({ lead, onSaved, onClose }: ConvertLeadDialogProps & { onSaved: (email: string) => void }) {
  const invalidateAll = useInvalidateAll()
  const form = useForm({
    initial: { email: '' },
    validate: v => ({ email: emailProblem(v.email) }),
    send: v => updateLead(lead.id, v),
    onDone: v => {
      void invalidateAll()
      onSaved(v.email)
    },
  })
  return (
    <Dialog title={`Convert ${leadName(lead)}`} description="A student signs in with their email, and this lead has none yet." busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Input label="Email" type="email" maxLength={100} autoComplete="off" {...form.field('email')} />
        <div><DialogFooter error={form.formError} busy={form.busy} submitLabel="Save and continue" onCancel={onClose} /></div>
      </form>
    </Dialog>
  )
}

function ConvertForm({ lead, email, onClose }: ConvertLeadDialogProps & { email: string }) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const terms = useBatchTerms()
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true)
  const form = useForm({
    initial: { ...noTerms, password: '' },
    untrimmed: ['password'],
    validate: v => ({ ...terms.problems(v), password: isValidPassword(v.password) ? undefined : PASSWORD_RULE }),
    send: v => convertLead(lead.id, { ...terms.body(v), password: v.password, sendWelcomeEmail }),
    onDone: () => {
      toast(`${leadName(lead)} is now a student in ${terms.batch?.label}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title={`Convert ${leadName(lead)}`}
      description={<>Creates a student account that signs in as <span className="wrap-anywhere text-ink">{email}</span>, and enrolls it in a batch.</>}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <BatchTermsFields terms={terms} courseId={lead.courseId} form={form} />
        <PasswordInput label="Initial password" maxLength={100} hint={PASSWORD_RULE} {...form.field('password')} />
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" className="size-4 accent-accent" checked={sendWelcomeEmail} onChange={e => setSendWelcomeEmail(e.target.checked)} />
          Send a welcome email
        </label>
        <div><DialogFooter error={form.formError} busy={form.busy} submitLabel="Convert to student" onCancel={onClose} /></div>
      </form>
    </Dialog>
  )
}
