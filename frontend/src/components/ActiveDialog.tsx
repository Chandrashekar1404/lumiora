import { useInvalidateAll } from '../api/useInvalidateAll'
import { ConfirmDialog, useToast } from './ui'

type ActiveDialogProps = {
  name: string
  active: boolean
  /** What deactivating, or activating again, means for this record. */
  whenDeactivating: string
  whenActivating: string
  setActive: (active: boolean) => Promise<void>
  onClose: () => void
}

/** Asks before a record is deactivated or activated again, then refreshes everything. */
export function ActiveDialog({ name, active, whenDeactivating, whenActivating, setActive, onClose }: ActiveDialogProps) {
  const toast = useToast()
  const invalidateAll = useInvalidateAll()
  return (
    <ConfirmDialog
      title={`${active ? 'Deactivate' : 'Activate'} ${name}?`}
      description={active ? whenDeactivating : whenActivating}
      confirmLabel={active ? 'Deactivate' : 'Activate'}
      danger={active}
      onConfirm={async () => {
        await setActive(!active)
        toast(`${active ? 'Deactivated' : 'Activated'} ${name}`)
        void invalidateAll()
      }}
      onClose={onClose}
    />
  )
}
