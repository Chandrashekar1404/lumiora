import { useEnrollmentTrend } from '../../api/dashboard'
import { BarChart } from './BarChart'
import { DashboardCard } from './DashboardCard'

/** New enrollments per month; the backend scopes it to the organization, or the platform for a super admin. */
export function EnrollmentsCard({ today }: { today: Date }) {
  const trend = useEnrollmentTrend(today)
  const months = trend.data
  const total = months?.reduce((sum, m) => sum + m.count, 0)

  return (
    <DashboardCard
      title="Enrollments"
      subtitle={total === undefined ? 'Last 6 months' : `Last 6 months · ${total} new students`}
      query={trend}
    >
      {months && (
        <BarChart
          label="Enrollments per month"
          bars={months.map(m => ({ label: m.label, value: m.count, display: String(m.count), current: m.current }))}
        />
      )}
    </DashboardCard>
  )
}
