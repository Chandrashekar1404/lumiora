import { Download } from 'lucide-react'
import type { ReactNode } from 'react'
import { attendanceLabel } from '../../api/attendance'
import { enrollmentStatusLabel } from '../../api/enrollments'
import { leadStatusLabel } from '../../api/leads'
import { paymentMethodLabel } from '../../api/payments'
import { exportCsv, useAttendanceReport, useEnrollmentReport, useFinanceReport, useLeadReport, type Dataset, type ReportScope } from '../../api/reports'
import type { EnrollmentStatus, LeadStatus } from '../../api/types'
import { BarList } from '../../components/dashboard/BarList'
import { DashboardCard, type CardQuery } from '../../components/dashboard/DashboardCard'
import { Button } from '../../components/ui'
import { countLabel, formatMoney, formatPercent } from '../../lib/format'
import { useDownload } from '../../lib/useDownload'

type ReportCardProps = { title: string; subtitle?: string; query: CardQuery; dataset: Dataset; scope: ReportScope; children: ReactNode }

/** A report with its CSV export. The export's error stays in the card it belongs to. */
function ReportCard({ title, subtitle, query, dataset, scope, children }: ReportCardProps) {
  const csv = useDownload()
  return (
    <DashboardCard
      title={title}
      subtitle={subtitle}
      query={query}
      actions={
        <Button size="sm" variant="secondary" aria-label={`Export ${dataset} as CSV`} loading={csv.busy} leftIcon={<Download aria-hidden className="size-4" />} onClick={() => void csv.run(() => exportCsv(dataset, scope))}>
          CSV
        </Button>
      }
    >
      {csv.error && <p role="alert" className="mb-4 text-sm text-danger">{csv.error}</p>}
      {children}
    </DashboardCard>
  )
}

/** The figure a report is about, with what it means. */
function Figure({ value, note }: { value: string; note?: string }) {
  return (
    <div className="mb-5">
      <p className="text-2xl wrap-anywhere tabular-nums text-ink">{value}</p>
      {note && <p className="mt-1 text-xs text-ink-muted">{note}</p>}
    </div>
  )
}

export function FinanceCards({ scope }: { scope: ReportScope }) {
  const finance = useFinanceReport(scope)
  const summary = finance.data?.summary

  return (
    <>
      <ReportCard title="Collected" subtitle="Payments dated in this period" query={finance} dataset="payments" scope={scope}>
        {finance.data && summary && (
          <>
            <Figure value={formatMoney(summary.successfulPaymentAmount)} note={countLabel(summary.successfulPayments, 'payment', 'payments')} />
            <BarList items={finance.data.collectionsByMethod.map(m => ({ key: m.method, label: paymentMethodLabel[m.method], count: m.amount, display: formatMoney(m.amount) }))} />
            {summary.cancelledPayments > 0 && (
              <p className="mt-5 text-xs text-ink-muted">
                {`${countLabel(summary.cancelledPayments, 'cancelled payment', 'cancelled payments')}, ${formatMoney(summary.cancelledPaymentAmount)}`}
              </p>
            )}
          </>
        )}
      </ReportCard>
      <DashboardCard title="Fees" subtitle="As of today, whatever the period" query={finance}>
        {summary && (
          <dl className="flex flex-col divide-y divide-line text-sm">
            {[
              ['Total after discounts', summary.totalPayable],
              ['Paid', summary.totalPaid],
              ['Balance', summary.totalBalance],
              ['Overdue', summary.overdueAmount],
            ].map(([label, amount]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 py-3">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="text-base wrap-anywhere tabular-nums text-ink">{formatMoney(Number(amount))}</dd>
              </div>
            ))}
          </dl>
        )}
      </DashboardCard>
    </>
  )
}

export function EnrollmentCard({ scope }: { scope: ReportScope }) {
  const report = useEnrollmentReport(scope)
  return (
    <ReportCard title="Enrollments" subtitle="Enrolled in this period" query={report} dataset="enrollments" scope={scope}>
      {report.data && (
        <>
          <Figure value={String(report.data.totalEnrollments)} />
          <BarList items={Object.entries(enrollmentStatusLabel).map(([key, label]) => ({ key, label, count: report.data.byStatus[key as EnrollmentStatus] ?? 0 }))} />
        </>
      )}
    </ReportCard>
  )
}

export function AttendanceCard({ scope }: { scope: ReportScope }) {
  const report = useAttendanceReport(scope)
  const s = report.data?.summary
  return (
    <ReportCard title="Attendance" subtitle="Recorded in this period" query={report} dataset="attendance" scope={scope}>
      {s && (
        <>
          <Figure value={formatPercent(s.totalSessions > 0 ? s.attendancePercentage : null)} note={`${countLabel(s.totalSessions, 'record', 'records')}. Late counts as present, a half day as half.`} />
          <BarList
            items={[
              { key: 'PRESENT', label: attendanceLabel.PRESENT, count: s.present },
              { key: 'LATE', label: attendanceLabel.LATE, count: s.late },
              { key: 'HALF_DAY', label: attendanceLabel.HALF_DAY, count: s.halfDay },
              { key: 'ABSENT', label: attendanceLabel.ABSENT, count: s.absent },
            ]}
          />
        </>
      )}
    </ReportCard>
  )
}

export function LeadCard({ scope }: { scope: ReportScope }) {
  const report = useLeadReport(scope)
  const { byStatus, conversionPercentage, totalLeads } = report.data ?? {}
  const closed = (byStatus?.CONVERTED ?? 0) + (byStatus?.LOST ?? 0)
  return (
    <ReportCard title="Leads" subtitle="Added in this period" query={report} dataset="leads" scope={scope}>
      {report.data && (
        <>
          <Figure
            value={formatPercent(closed > 0 ? conversionPercentage! : null)}
            note={`of converted and lost leads were converted · ${countLabel(totalLeads!, 'lead', 'leads')}`}
          />
          <BarList items={Object.entries(leadStatusLabel).map(([key, label]) => ({ key, label, count: byStatus?.[key as LeadStatus] ?? 0, highlight: key === 'CONVERTED' }))} />
        </>
      )}
    </ReportCard>
  )
}
