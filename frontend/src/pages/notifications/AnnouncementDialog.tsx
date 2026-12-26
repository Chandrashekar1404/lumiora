import { useState } from 'react'
import { ApiError } from '../../api/client'
import { sendAnnouncement } from '../../api/notifications'
import { useOrganizations } from '../../api/organizations'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { countLabel } from '../../lib/format'
import { useForm } from '../../lib/useForm'
import { useSubmit } from '../../lib/useSubmit'

const audiences = [
  { value: 'STUDENT', label: 'Students' },
  { value: 'TRAINER', label: 'Trainers' },
  { value: 'COUNSELOR', label: 'Counselors' },
  { value: 'ACCOUNTANT', label: 'Accountants' },
  { value: 'TEAM_LEADER', label: 'Team leaders' },
  { value: 'TRAINER_QUALITY_MANAGER', label: 'Trainer quality managers' },
  { value: 'ADMIN', label: 'Admins' },
]

/** Written first, then confirmed, because it reaches many people at once. */
export function AnnouncementDialog({ onClose }: { onClose: () => void }) {
  const user = useAuth().user!
  const isSuperAdmin = user.role === 'SUPER_ADMIN'
  const organizations = (useOrganizations(isSuperAdmin).data ?? []).filter(o => o.active)
  const [confirming, setConfirming] = useState(false)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const form = useForm({
    initial: { organizationId: isSuperAdmin ? '' : String(user.organizationId), targetRole: '', title: '', message: '' },
    validate: v => ({
      organizationId: v.organizationId ? undefined : 'Organization is required',
      title: v.title ? undefined : 'Title is required',
      message: v.message ? undefined : 'Message is required',
    }),
    send: () => Promise.resolve(),
    onDone: () => setConfirming(true),
  })
  const { organizationId, targetRole, title, message } = form.values

  const { submit, busy, formError, fieldErrors } = useSubmit(
    async () => {
      try {
        const { sentCount } = await sendAnnouncement({
          organizationId: Number(organizationId),
          targetRole: targetRole || undefined,
          title: title.trim(),
          message: message.trim(),
        })
        toast(`Sent to ${countLabel(sentCount, 'person', 'people')}`)
      } catch (err) {
        if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
          throw new ApiError(err.status, 'This announcement may have been sent. Check with someone who should have it before you send it again.')
        }
        throw err
      }
    },
    () => {
      void invalidateAll()
      onClose()
    },
  )

  if (confirming) {
    const place = isSuperAdmin ? organizations.find(o => String(o.id) === organizationId)?.name : user.organizationName
    const people = audiences.find(a => a.value === targetRole)?.label.toLowerCase()
    return (
      <Dialog
        key="confirm"
        title="Send this announcement?"
        description={`Send to ${people ? `all ${people} of` : 'everyone at'} ${place}? It can't be taken back.`}
        busy={busy}
        onClose={onClose}
      >
        <div className="mb-5 max-h-60 overflow-y-auto rounded-md border border-line p-4">
          <p className="font-medium wrap-anywhere">{title.trim()}</p>
          <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-ink-muted">{message.trim()}</p>
        </div>
        <DialogFooter
          error={formError ?? Object.values(fieldErrors)[0] ?? null}
          busy={busy}
          submitLabel="Send"
          cancelLabel="Back"
          onCancel={() => setConfirming(false)}
          onSubmit={() => void submit()}
        />
      </Dialog>
    )
  }

  return (
    <Dialog key="write" title="Send announcement" busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        {isSuperAdmin && (
          <Select
            label="Organization"
            placeholder="Choose an organization"
            options={organizations.map(o => ({ value: String(o.id), label: o.name }))}
            {...form.field('organizationId')}
          />
        )}
        <Select label="Send to" placeholder="Everyone" options={audiences} {...form.field('targetRole')} />
        <Input label="Title" maxLength={200} autoComplete="off" {...form.field('title')} />
        <Textarea label="Message" rows={5} maxLength={2000} {...form.field('message')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel="Continue" onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
