import { useTeachingBatches } from '../../api/batches'
import type { Schemas } from '../../api/contract'
import { createMaterial, materialTypeLabel, updateMaterial } from '../../api/materials'
import { withCurrent } from '../../api/query'
import type { Material, MaterialType } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { Dialog, DialogFooter, Input, Select, Textarea, useToast } from '../../components/ui'
import { changedFields } from '../../lib/changedFields'
import { linkProblem } from '../../lib/link'
import { useForm } from '../../lib/useForm'

const typeOptions = Object.entries(materialTypeLabel).map(([value, label]) => ({ value, label }))

/** Shares a link with a batch, or edits `material`. */
export function MaterialFormDialog({ material, onClose }: { material?: Material; onClose: () => void }) {
  const organizationId = useAuth().user!.organizationId!
  const batches = useTeachingBatches(!material)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const initial = {
    batchId: material?.batchId ? String(material.batchId) : '',
    title: material?.title ?? '',
    type: material?.type ?? '',
    resourceUrl: material?.resourceUrl ?? '',
    description: material?.description ?? '',
  }
  const form = useForm({
    initial,
    validate: v => ({
      batchId: v.batchId ? undefined : 'Batch is required',
      title: v.title ? undefined : 'Title is required',
      type: v.type ? undefined : 'Type is required',
      resourceUrl: linkProblem(v.resourceUrl),
    }),
    send: async v => {
      if (!material) {
        return createMaterial({
          organizationId,
          batchId: Number(v.batchId),
          title: v.title,
          type: v.type as MaterialType,
          resourceUrl: v.resourceUrl,
          description: v.description || undefined,
        })
      }
      const { title, type, resourceUrl, description } = changedFields(initial, v)
      const body: Schemas['MaterialUpdateRequest'] = { title, type: type as MaterialType | undefined, resourceUrl, description }
      if (Object.values(body).some(value => value !== undefined)) return updateMaterial(material.id, body)
    },
    onDone: v => {
      toast(material ? `Saved changes to ${v.title}` : `Added ${v.title}`)
      void invalidateAll()
      onClose()
    },
  })

  return (
    <Dialog
      title={material ? `Edit ${material.title}` : 'Add material'}
      description={material ? undefined : 'Students of the batch are notified.'}
      busy={form.busy}
      onClose={onClose}
    >
      <form {...form.formProps} className="flex flex-col gap-4">
        <Select
          label="Batch"
          placeholder={material ? undefined : 'Choose a batch'}
          options={withCurrent(batches.options, material?.batchId, material?.batchName)}
          disabled={material !== undefined}
          hint={batches.hint}
          {...form.field('batchId')}
        />
        <Input label="Title" maxLength={150} autoComplete="off" {...form.field('title')} />
        <Select label="Type" placeholder={material ? undefined : 'Choose a type'} options={typeOptions} {...form.field('type')} />
        <Input
          label="Link"
          type="url"
          maxLength={2048}
          autoComplete="off"
          hint="Paste a link, for example from Google Drive or YouTube. Make sure your students can open it."
          {...form.field('resourceUrl')}
        />
        <Textarea label="Description" maxLength={2000} {...form.field('description')} />
        <div>
          <DialogFooter error={form.formError} busy={form.busy} submitLabel={material ? 'Save changes' : 'Add material'} onCancel={onClose} />
        </div>
      </form>
    </Dialog>
  )
}
