import { Card, EmptyState } from '../components/ui'
import { PageHeader } from '../components/PageHeader'

/** Stand-in for module pages until they are built (step 4). */
export function ModulePlaceholder({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={title} />
      <Card>
        <EmptyState
          title="Coming in a later step"
          description="This page is being built. Use the menu to go back to the dashboard."
        />
      </Card>
    </div>
  )
}
