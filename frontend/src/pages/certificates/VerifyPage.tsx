import type { ReactNode } from 'react'
import { useParams } from 'react-router'
import { useVerification } from '../../api/certificates'
import type { CertificateVerification } from '../../api/types'
import { CardError } from '../../components/dashboard/CardError'
import { Logo } from '../../components/Logo'
import { Badge, Card } from '../../components/ui'
import { shortDate } from '../../lib/format'

function Details({ certificate: c }: { certificate: CertificateVerification }) {
  const rows = [
    ['Student', c.studentName],
    ['Course', c.courseName],
    ['Institute', c.organizationName],
    ['Issued', shortDate(c.issueDate)],
    ['Achievement', c.achievement],
  ].filter(([, value]) => value)
  return (
    <dl className="mt-6 divide-y divide-line border-t border-line">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[112px_1fr] gap-4 py-3 text-sm">
          <dt className="text-ink-muted">{label}</dt>
          <dd className="wrap-anywhere text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Public: tells anyone who holds a certificate whether it is genuine. */
export function VerifyPage() {
  const number = useParams().number!
  const { data, isError, isPending, refetch } = useVerification(number)

  function verdict(title: string, text: string, badge?: ReactNode) {
    return (
      <>
        {badge}
        <h1 className="mt-3 text-2xl text-ink">{title}</h1>
        <p className="mt-1 font-mono text-[13px] wrap-anywhere text-ink-muted">{number}</p>
        <p className="mt-3 text-sm text-ink-muted">{text}</p>
        {data && <Details certificate={data} />}
      </>
    )
  }

  function content() {
    if (isError) return <CardError onRetry={() => void refetch()} />
    if (isPending) return <div aria-hidden className="h-64 animate-pulse rounded-md bg-canvas" />
    if (!data) return verdict('No certificate has this number', 'Check the number for typing mistakes.', <Badge>Unknown</Badge>)
    if (data.valid) return verdict('Valid certificate', 'It was issued through Lumiora and is still valid.', <Badge status="success">Valid</Badge>)
    return verdict('This certificate was revoked', 'It was issued through Lumiora but is no longer valid.', <Badge status="danger">Revoked</Badge>)
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-8 px-4 py-10">
      <Logo />
      <Card>{content()}</Card>
    </main>
  )
}
