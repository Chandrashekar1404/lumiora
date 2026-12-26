import { Ban, Download, Plus } from 'lucide-react'
import { useState } from 'react'
import { downloadCertificate, revokeCertificate, useCertificates } from '../../api/certificates'
import { ApiError } from '../../api/client'
import type { Certificate } from '../../api/types'
import { useInvalidateAll } from '../../api/useInvalidateAll'
import { useAuth } from '../../auth/authContext'
import { IconButton } from '../../components/IconButton'
import { LoadedList } from '../../components/LoadedList'
import { PageHeader } from '../../components/PageHeader'
import { SearchBox } from '../../components/SearchBox'
import { StackedCell } from '../../components/StackedCell'
import { Button, Card, ConfirmDialog, useToast, type Column } from '../../components/ui'
import { countLabel, shortDate } from '../../lib/format'
import { matches } from '../../lib/matches'
import { useListParams } from '../../lib/useListParams'
import { IssueCertificateDialog } from './IssueCertificateDialog'

const FILTERS = ['search'] as const

/** An admin issues and revokes certificates; a student downloads their own. */
export function CertificatesPage() {
  const canManage = useAuth().user!.role === 'ADMIN'
  const { values, set, clear } = useListParams(FILTERS)
  const [open, setOpen] = useState<{ dialog: 'issue' } | { dialog: 'revoke'; certificate: Certificate } | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const close = () => setOpen(null)
  const toast = useToast()
  const invalidateAll = useInvalidateAll()

  const query = useCertificates()
  const all = query.data ?? []
  const rows = all.filter(c => matches(values.search, c.studentName, c.studentEmail, c.courseName, c.batchName, c.certificateNumber))

  async function download(certificate: Certificate) {
    setDownloadError(null)
    try {
      await downloadCertificate(certificate)
    } catch (err) {
      setDownloadError(err instanceof ApiError ? err.message : "Couldn't download the certificate. Try again.")
    }
  }

  const columns: Column<Certificate>[] = [
    { key: 'course', header: 'Course', render: c => <StackedCell main={c.courseName} sub={c.batchName} /> },
    { key: 'number', header: 'Number', width: 204, mono: true, render: c => c.certificateNumber },
    { key: 'issued', header: 'Issued', width: 120, render: c => shortDate(c.issueDate) },
    {
      key: 'actions',
      header: canManage ? 'Actions' : 'Download',
      width: 96,
      align: 'right',
      render: c => (
        <>
          <IconButton label={canManage ? `Download the certificate of ${c.studentName}` : `Download the certificate for ${c.courseName}`} icon={Download} onClick={() => void download(c)} />
          {canManage && <IconButton label={`Revoke the certificate of ${c.studentName}`} icon={Ban} onClick={() => setOpen({ dialog: 'revoke', certificate: c })} />}
        </>
      ),
    },
  ]
  if (canManage) columns.unshift({ key: 'student', header: 'Student', render: c => <StackedCell main={c.studentName} sub={c.studentEmail} /> })
  else columns.splice(1, 0, { key: 'achievement', header: 'Achievement', render: c => <span className="wrap-break-word whitespace-normal">{c.achievement ?? '—'}</span> })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Certificates"
        subtitle={query.data && countLabel(all.length, 'certificate', 'certificates')}
        actions={
          canManage && (
            <Button leftIcon={<Plus aria-hidden className="size-4" />} disabled={!query.data} onClick={() => setOpen({ dialog: 'issue' })}>Issue certificate</Button>
          )
        }
      />
      <Card>
        {canManage && (
          <div className="mb-4 max-w-md">
            <SearchBox label="Search certificates" placeholder="Student, course or number" value={values.search} onChange={v => set('search', v)} />
          </div>
        )}
        {downloadError && <p role="alert" className="mb-4 text-sm text-danger">{downloadError}</p>}
        <LoadedList query={query} rows={rows} columns={columns} getRowKey={c => c.id} minWidth={800} plural="certificates" filtered={values.search !== ''} onClearFilters={clear} />
      </Card>

      {open?.dialog === 'issue' && <IssueCertificateDialog certificates={all} onClose={close} />}
      {open?.dialog === 'revoke' && (
        <ConfirmDialog
          title="Revoke this certificate?"
          description={`${open.certificate.studentName}, ${open.certificate.courseName}. The certificate stops being valid for anyone who checks it, and disappears from this list. This can't be undone, and no new certificate can be issued for this enrollment.`}
          confirmLabel="Revoke"
          danger
          onConfirm={async () => {
            await revokeCertificate(open.certificate.id)
            toast(`Revoked the certificate of ${open.certificate.studentName}`)
            void invalidateAll()
          }}
          onClose={close}
        />
      )}
    </div>
  )
}
