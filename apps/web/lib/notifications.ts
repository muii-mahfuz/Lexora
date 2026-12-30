import type { FirmNotification } from './api/notifications-api';
import { formatMoment } from './due.ts';
import { sentence } from './format.ts';

/** What a notification says, and where it leads inside the firm. It speaks of things as they are now. */
export function describeNotification({ type, matter, target }: FirmNotification): { title: string; detail: string | null; path: string } {
  const at = (rest = '') => `/matters/${matter.id}${rest}`;
  const { event } = target;
  switch (type) {
    case 'matter_assigned': return { title: 'You are on a new Matter', detail: null, path: at() };
    case 'task_assigned': return { title: `Task for you: ${target.title ?? 'a task'}`, detail: null, path: at(`/tasks?task=${target.id}`) };
    case 'event_assigned':
    case 'event_changed': {
      const kind = event ? sentence(event.kind) : 'Court date';
      const news = type === 'event_assigned' ? 'for you' : event && event.status !== 'scheduled' ? event.status : 'changed';
      return { title: `${kind} ${news}: ${target.title ?? 'a court date'}`, detail: event && formatMoment(event.startsAt), path: at(`/court-dates?date=${target.id}`) };
    }
    case 'mentioned': return { title: `${target.by ?? 'Someone'} mentioned you in a note`, detail: target.title && `On the task “${target.title}”`, path: at(`/notes?note=${target.id}`) };
  }
}

export function unreadLabel(count: number): string {
  return count === 0 ? 'No unread notifications' : `${count} unread ${count === 1 ? 'notification' : 'notifications'}`;
}
