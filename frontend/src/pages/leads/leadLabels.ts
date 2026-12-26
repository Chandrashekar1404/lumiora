import type { Lead } from '../../api/types'

export function leadName(lead: Pick<Lead, 'firstName' | 'lastName'>): string {
  return [lead.firstName, lead.lastName].filter(Boolean).join(' ')
}

/** Still being worked on: neither converted nor lost. */
export function isOpenLead(lead: Pick<Lead, 'status'>): boolean {
  return lead.status !== 'CONVERTED' && lead.status !== 'LOST'
}
