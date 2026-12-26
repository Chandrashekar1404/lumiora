import type { ReactNode } from 'react'
import { LIST_FAILED } from '../api/query'
import { useInvalidateAll } from '../api/useInvalidateAll'
import { useForm } from '../lib/useForm'
import { Dialog, DialogFooter, Select, useToast } from './ui'

const NOBODY = 'none'

export type Assignee = { id: number; name: string; /** How much they have already, e.g. "4 open leads". */ load: string }

type AssignDialogProps = {
  title: string
  description?: ReactNode
  /** What the person is, as in "Counselor". */
  label: string
  people: Assignee[] | undefined
  failed: boolean
  /** Offer "Nobody", to take the work back. */
  canClear: boolean
  /** Sends it and returns what to say about it. `null` means nobody. */
  onAssign: (person: Assignee | null) => Promise<string>
  onClose: () => void
  onDone?: () => void
}

/** Gives work to one person. */
export function AssignDialog({ title, description, label, people, failed, canClear, onAssign, onClose, onDone }: AssignDialogProps) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  const form = useForm({
    initial: { person: '' },
    validate: v => ({ person: v.person ? undefined : `Choose a ${label.toLowerCase()}` }),
    send: async v => toast(await onAssign(people?.find(p => String(p.id) === v.person) ?? null)),
    onDone: () => {
      void invalidateAll()
      onDone?.()
      onClose()
    },
  })
  const options = [
    ...(people ?? []).map(p => ({ value: String(p.id), label: `${p.name} · ${p.load}` })),
    ...(canClear ? [{ value: NOBODY, label: 'Nobody' }] : []),
  ]

  return (
    <Dialog title={title} description={description} busy={form.busy} onClose={onClose}>
      <form {...form.formProps} className="flex flex-col gap-4">
        <Select label={label} placeholder={`Choose a ${label.toLowerCase()}`} options={options} hint={failed ? LIST_FAILED : undefined} {...form.field('person')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel="Assign" onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
