import { useState } from 'react'
import { PageHeader } from '../../components/PageHeader'
import { dashboardSubtitle } from '../../lib/format'

export function TeamLeaderDashboardPage() {
  const [now] = useState(() => new Date())
  return <PageHeader title="Dashboard" subtitle={dashboardSubtitle(now)} />
}
