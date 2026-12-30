import type { FirmDate, FirmTask } from './api/firm-work-api';
import type { IntakeListItem } from './api/intake-api';
import type { InvitationRow } from './api/people-api';
import { daysUntil, describeDue, formatMoment, todayInDhaka } from './due.ts';
import type { SectionKey } from './navigation';

export interface Waiting {
  id: string;
  section: Extract<SectionKey, 'intake' | 'people' | 'tasks' | 'calendar'>;
  title: string;
  /** What is known so far, so the person can choose where to start. */
  detail: string;
  since: string | null;
  action: string;
  /** Path inside the firm. */
  path: string;
  /** Marked with a warning sign: a potential conflict, or work that is late. */
  alert: boolean;
}

/** Everything that waits for this person, by kind of work and then longest waiting first. */
export function waitingFor({ intakes = [], invitations = [], tasks = [], dates = [], can, membershipId, now = new Date() }: {
  intakes?: IntakeListItem[];
  invitations?: InvitationRow[];
  tasks?: FirmTask[];
  dates?: FirmDate[];
  can: (permission: string) => boolean;
  membershipId: string;
  now?: Date;
}): Waiting[] {
  const decides = can('intake.decide');
  const requests: Waiting[] = [];
  for (const row of intakes) {
    const item = { id: row.id, section: 'intake' as const, title: row.applicantName, path: `/intake/${row.id}`, alert: row.conflictResult === 'potential_conflict' };
    if (row.state === 'awaiting_approval' && decides) {
      requests.push({ ...item, action: 'Decide', detail: item.alert ? 'Potential conflict, checked' : 'No conflict found, checked', since: row.checkedAt ?? row.updatedAt });
    } else if (row.state === 'conflict_check' && !decides) {
      requests.push({ ...item, action: 'Record result', detail: 'Names searched', since: row.updatedAt });
    } else if (row.state === 'submitted' && !decides) {
      requests.push({ ...item, action: 'Check conflicts', detail: 'Received', since: row.createdAt });
    }
  }
  requests.sort((a, b) => (a.since ?? '').localeCompare(b.since ?? ''));

  const people: Waiting[] = [];
  for (const row of invitations) {
    const item = { id: row.id, section: 'people' as const, title: row.email, since: null, alert: false };
    if (row.status === 'awaiting_approval' && row.approval?.requesterId !== membershipId && can('role.approve_privileged')) {
      people.unshift({ ...item, action: 'Review', detail: `Needs your approval to join as ${row.role.replaceAll('_', ' ')}`, path: '/members?view=approvals' });
    } else if (row.status === 'expired') {
      people.push({ ...item, action: 'Resend', detail: 'Invitation expired before they joined', path: '/members?view=invitations' });
    }
  }
  const today = todayInDhaka(now);
  const due: Waiting[] = tasks.filter((task) => task.assignee.id === membershipId && daysUntil(task.dueOn, today) <= 0).map((task) => ({
    id: task.id, section: 'tasks', title: task.title, detail: `${describeDue(task.dueOn, today).label}, ${task.matter.title}`, since: null,
    action: 'Open task', path: `/matters/${task.matter.id}/tasks?task=${task.id}`, alert: daysUntil(task.dueOn, today) < 0,
  }));
  const unsaid: Waiting[] = dates.filter((date) => date.status === 'scheduled' && new Date(date.startsAt) < now && date.responsible.some((person) => person.id === membershipId)).map((date) => ({
    id: date.id, section: 'calendar', title: date.title, detail: `How did it go? ${formatMoment(date.startsAt)}, ${date.matter.title}`, since: null,
    action: 'Say how it went', path: `/matters/${date.matter.id}/court-dates?date=${date.id}`, alert: false,
  }));
  return [...requests, ...unsaid, ...due, ...people];
}
