import {api} from '@/lib/api';
import type {NotificationList} from '@/types/models';

/** GET /v1/me/notifications — newest first, with the unread count. */
export async function listNotifications(): Promise<NotificationList> {
  const {data} = await api.get<NotificationList>('/me/notifications');
  return data;
}

/** GET /v1/me/notifications/unread — the count on the bell. */
export async function getUnreadCount(): Promise<number> {
  const {data} = await api.get<{unread: number}>('/me/notifications/unread');
  return data.unread;
}

/**
 * POST /v1/me/notifications/read — these, or every unread one when `ids` is
 * left out. Returns how many are still unread.
 */
export async function markNotificationsRead(ids?: string[]): Promise<number> {
  const {data} = await api.post<{unread: number}>(
    '/me/notifications/read',
    ids ? {ids} : {},
  );
  return data.unread;
}
