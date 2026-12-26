import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import type { Material, MaterialType } from './types'

export const materialTypeLabel: Record<MaterialType, string> = {
  PDF: 'PDF',
  VIDEO: 'Video',
  DOCUMENT: 'Document',
  PRESENTATION: 'Presentation',
  LINK: 'Link',
  OTHER: 'Other',
}

/** Materials of a trainer's or student's batches, and those shared with a whole course. */
export function useMaterials() {
  return useQuery({ queryKey: ['materials'], queryFn: () => api<Material[]>('/api/materials') })
}

export function createMaterial(body: Schemas['MaterialCreateRequest']): Promise<Material> {
  return api('/api/materials', { method: 'POST', json: body })
}

/** Fields left out stay as they are. */
export function updateMaterial(id: number, body: Schemas['MaterialUpdateRequest']): Promise<Material> {
  return api(`/api/materials/${id}`, { method: 'PUT', json: body })
}

/** For good: the backend has no way to bring a material back. */
export function removeMaterial(id: number): Promise<void> {
  return api(`/api/materials/${id}`, { method: 'DELETE' })
}
