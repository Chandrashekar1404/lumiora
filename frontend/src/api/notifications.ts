import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { Schemas } from './contract'
import type { Notification } from './types'

/** All of one's own notifications, newest first: the backend does not page them. */
export function useNotifications() {
  return useQuery({ queryKey: ['notifications'], queryFn: () => api<Notification[]>('/api/notifications') })
}

export function markRead(id: number): Promise<unknown> {
  return api(`/api/notifications/${id}/read`, { method: 'PUT' })
}

export function markAllRead(): Promise<unknown> {
  return api('/api/notifications/read-all', { method: 'PUT' })
}

/** Goes to every active user of the organization, or to those with `targetRole`. It can't be taken back. */
export function sendAnnouncement(body: Omit<Schemas['NotificationBroadcastRequest'], 'type'>): Promise<{ sentCount: number }> {
  return api('/api/notifications/broadcast', { method: 'POST', json: { ...body, type: 'ANNOUNCEMENT' } })
}
