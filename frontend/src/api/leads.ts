import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import { listQuery, PAGE_SIZE } from './query'
import type { Lead, LeadConversion, LeadSource, LeadStats, LeadStatus, PageResponse } from './types'

export const leadStatusLabel: Record<LeadStatus, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  INTERESTED: 'Interested',
  // Not "Follow-up due": this is the stage, whatever the follow-up date.
  FOLLOW_UP: 'Follow-up',
  CONVERTED: 'Converted',
  LOST: 'Lost',
}

export const leadSourceLabel: Record<LeadSource, string> = {
  WEBSITE: 'Website',
  WALK_IN: 'Walk-in',
  REFERRAL: 'Referral',
  SOCIAL_MEDIA: 'Social media',
  PHONE: 'Phone',
  ADVERTISEMENT: 'Advertisement',
  OTHER: 'Other',
}

/** `unassigned: 'true'` keeps open leads nobody has. */
export type LeadFilters = { search: string; status: string; source: string; courseId: string; counselorId: string; unassigned: string; page: number }

/** One page of leads, newest first. Counselors only ever get their own. */
export function useLeads(filters: LeadFilters, enabled = true) {
  const query = listQuery(filters)
  return useQuery({
    queryKey: ['leads', query],
    queryFn: ({ signal }) => api<PageResponse<Lead>>(`/api/leads?${query}`, { signal }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Open leads with a follow-up date up to today, longest waiting first. */
export function useFollowUpsDue(page = 0, size = PAGE_SIZE, enabled = true) {
  return useQuery({
    queryKey: ['leads', 'follow-ups', page, size],
    queryFn: () => api<PageResponse<Lead>>(`/api/leads/follow-ups?size=${size}&page=${page}`),
    placeholderData: keepPreviousData,
    enabled,
  })
}

/** Counts of every lead the user may see. */
export function useLeadStats() {
  return useQuery({ queryKey: ['leads', 'stats'], queryFn: () => api<LeadStats>('/api/leads/stats') })
}

export function createLead(body: Schemas['LeadCreateRequest']): Promise<Lead> {
  return api('/api/leads', { method: 'POST', json: body })
}

/** Fields left out stay as they are. A converted lead accepts only `notes`. */
export function updateLead(id: number, body: Schemas['LeadUpdateRequest']): Promise<Lead> {
  return api(`/api/leads/${id}`, { method: 'PUT', json: body })
}

/** All of them or, if one can't be assigned, none. `null` takes them back. Returns how many changed counselor. */
export function assignLeads(leadIds: number[], counselorId: number | null): Promise<number> {
  return api('/api/leads/assignment', { method: 'PUT', json: { leadIds, counselorId } })
}

/** For good: the backend has no way back, and keeps the phone number and email taken. */
export function removeLead(id: number): Promise<void> {
  return api(`/api/leads/${id}`, { method: 'DELETE' })
}

/** Creates the student's account, their enrollment and, if wanted, their fee, all or nothing. */
export function convertLead(id: number, body: Schemas['LeadConversionRequest']): Promise<LeadConversion> {
  return api(`/api/leads/${id}/convert`, { method: 'POST', json: body })
}
