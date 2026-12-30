import { requestJson } from '../api-client';
import type { EventKind, EventStatus } from './court-dates-api';

export type NotificationType = 'matter_assigned' | 'task_assigned' | 'event_assigned' | 'event_changed' | 'mentioned';

export interface FirmNotification {
  id: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  matter: { id: string; number: string; title: string };
  /** What it is about, as it is now. */
  target: { type: 'matter' | 'task' | 'event' | 'comment'; id: string; title: string | null; by: string | null; event: { kind: EventKind; status: EventStatus; startsAt: string } | null };
}
export interface Notifications { unread: number; items: FirmNotification[] }

export function createNotificationsApi(orgId: string) {
  const base = `/api/v1/orgs/${encodeURIComponent(orgId)}/notifications`;
  return {
    /** `unattended` marks a refresh that no person is there for, so that it does not count as using the app. */
    list: (unattended: boolean) => requestJson<Notifications>(base, unattended ? { headers: { 'X-Lexora-Background': '1' } } : {}),
    markRead: (id: string) => requestJson<Notifications>(`${base}/${encodeURIComponent(id)}/read`, { method: 'POST' }),
    markAllRead: (seenAt: string) => requestJson<Notifications>(`${base}/read-all`, { method: 'POST', body: JSON.stringify({ seenAt }) }),
  };
}
