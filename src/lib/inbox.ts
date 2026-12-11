import {useSyncExternalStore} from 'react';
import {getUnreadCount, markNotificationsRead} from '@/services/notifications';

/**
 * The unread count on Home's bell, shared with the Notifications screen.
 * Every list or mark-read response sets it, so the badge never waits on a
 * fetch of its own once a screen already knows the number.
 */
let unread = 0;
const listeners = new Set<() => void>();

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
};
const read = () => unread;

export function setUnread(n: number): void {
  const next = Math.max(0, Math.floor(n) || 0);
  if (next === unread) return;
  unread = next;
  listeners.forEach((cb) => cb());
}

export function useUnreadCount(): number {
  return useSyncExternalStore(subscribe, read, read);
}

export async function refreshUnread(): Promise<void> {
  try {
    setUnread(await getUnreadCount());
  } catch {
    // Offline or signed out: keep the last count.
  }
}

/** A tapped push or row. Fire and forget; the badge follows the server. */
export function markRead(id: string): void {
  markNotificationsRead([id])
    .then(setUnread)
    .catch(() => {});
}
