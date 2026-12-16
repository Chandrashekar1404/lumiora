import { Card, EmptyState } from '../components/ui'
import { PageHeader } from '../components/PageHeader'

/** Dashboard stand-in for roles whose dashboard comes in step 4. */
export function RoleHomePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" />
      <Card>
        <EmptyState title="Your dashboard is coming in a later step" />
      </Card>
    </div>
  )
}
