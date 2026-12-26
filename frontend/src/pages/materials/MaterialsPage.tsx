import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { materialTypeLabel, removeMaterial, useMaterials } from '../../api/materials'
import type { Material } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { ExternalLink } from '../../components/ExternalLink'
import { IconButton } from '../../components/IconButton'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { Button, Card, ConfirmDialog, Select, useToast, type Column } from '../../components/ui'
import { knownValue } from '../../lib/activeFilter'
import { countLabel } from '../../lib/format'
import { matches } from '../../lib/matches'
import { useListParams } from '../../lib/useListParams'
import { MaterialFormDialog } from './MaterialFormDialog'

const FILTERS = ['search', 'type'] as const
const typeOptions = Object.entries(materialTypeLabel).map(([value, label]) => ({ value, label }))
const audience = (m: Material) => m.batchName ?? `Everyone in ${m.courseName}`

/** Links shared with a batch or a course: trainers manage those of their batches, students open them. */
export function MaterialsPage() {
  const canManage = useAuth().user!.role === 'TRAINER'
  const { values, set, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<{ dialog: 'add' } | { dialog: 'edit' | 'remove'; material: Material } | null>(null)
  const close = () => setOpen(null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const query = useMaterials()
  const type = knownValue(values.type, typeOptions)
  const rows = (query.data ?? [])
    .filter(m => (!type || m.type === type) && matches(values.search, m.title, m.description, audience(m)))
    .sort((a, b) => b.id - a.id)

  const columns: Column<Material>[] = [
    {
      key: 'title',
      header: 'Material',
      render: m => (
        <>
          <ExternalLink href={m.resourceUrl}>{m.title}</ExternalLink>
          {m.description && <div className="text-xs wrap-anywhere whitespace-pre-wrap text-ink-muted">{m.description}</div>}
        </>
      ),
    },
    { key: 'for', header: 'For', width: 240, render: audience },
    { key: 'type', header: 'Type', width: 120, render: m => materialTypeLabel[m.type] },
  ]
  if (canManage) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      // Trainers may not change what was shared with a whole course.
      render: m =>
        m.batchId !== null && (
          <>
            <IconButton label={`Edit ${m.title}`} icon={Pencil} onClick={() => setOpen({ dialog: 'edit', material: m })} />
            <IconButton label={`Remove ${m.title}`} icon={Trash2} onClick={() => setOpen({ dialog: 'remove', material: m })} />
          </>
        ),
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Materials"
        subtitle={query.data && countLabel(query.data.length, 'material', 'materials')}
        actions={canManage && <Button leftIcon={<Plus aria-hidden className="size-4" />} onClick={() => setOpen({ dialog: 'add' })}>Add material</Button>}
      />
      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_180px]">
          <SearchBox label="Search materials" placeholder="Title, description or batch" value={values.search} onChange={v => set('search', v)} />
          <Select label="Type" hideLabel placeholder="Any type" options={typeOptions} value={type} onChange={e => set('type', e.target.value)} />
        </div>
        <LoadedList query={query} rows={rows} columns={columns} getRowKey={m => m.id} minWidth={canManage ? 700 : 620} plural="materials" filtered={Boolean(values.search || type)} onClearFilters={clear} />
      </Card>

      {open?.dialog === 'add' && <MaterialFormDialog onClose={close} />}
      {open?.dialog === 'edit' && <MaterialFormDialog material={open.material} onClose={close} />}
      {open?.dialog === 'remove' && (
        <ConfirmDialog
          title={`Remove ${open.material.title}?`}
          description="Students no longer see it. This can't be undone."
          confirmLabel="Remove"
          danger
          onConfirm={async () => {
            await removeMaterial(open.material.id)
            toast(`Removed ${open.material.title}`)
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
