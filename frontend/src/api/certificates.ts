import { useQuery } from '@tanstack/react-query'
import { saveBlob } from '../lib/saveBlob'
import { api, ApiError, apiBlob } from './client'
import type { Schemas } from './contract'
import type { Certificate, CertificateVerification } from './types'

/** An admin's organization or a student's own certificates, latest first. Revoked ones are left out by the backend. */
export function useCertificates() {
  return useQuery({ queryKey: ['certificates'], queryFn: () => api<Certificate[]>('/api/certificates') })
}

export function issueCertificate(body: Schemas['CertificateCreateRequest']): Promise<Certificate> {
  return api('/api/certificates', { method: 'POST', json: body })
}

/** For good: the enrollment can never get another certificate. */
export function revokeCertificate(id: number): Promise<void> {
  return api(`/api/certificates/${id}`, { method: 'DELETE' })
}

export async function downloadCertificate(certificate: Certificate): Promise<void> {
  saveBlob(await apiBlob(`/api/certificates/${certificate.id}/pdf`), `${certificate.certificateNumber}.pdf`)
}

/** The public check behind the address printed on every certificate. `null` means that no certificate has this number. */
export function useVerification(number: string) {
  return useQuery({
    queryKey: ['verification', number],
    queryFn: async () => {
      try {
        return await api<CertificateVerification>(`/api/certificates/verify/${encodeURIComponent(number)}`, { auth: false })
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }
    },
  })
}
