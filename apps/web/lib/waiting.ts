import type { IntakeListItem } from './api/intake-api';
import type { InvitationRow } from './api/people-api';
import type { SectionKey } from './navigation';

export interface Waiting {
  id: string;
  section: Extract<SectionKey, 'intake' | 'people'>;
  title: string;
  /** What is known so far, so the person can choose where to start. */
  detail: string;
  since: string | null;
  action: string;
  /** Path inside the firm. */
  path: string;
  conflict: boolean;
}

/** Everything that waits for this person, by kind of work and then longest waiting first. */
export function waitingFor({ intakes = [], invitations = [], can, membershipId }: {
  intakes?: IntakeListItem[];
  invitations?: InvitationRow[];
  can: (permission: string) => boolean;
  membershipId: string;
}): Waiting[] {
  const decides = can('intake.decide');
  const requests: Waiting[] = [];
  for (const row of intakes) {
    const item = { id: row.id, section: 'intake' as const, title: row.applicantName, path: `/intake/${row.id}`, conflict: row.conflictResult === 'potential_conflict' };
    if (row.state === 'awaiting_approval' && decides) {
      requests.push({ ...item, action: 'Decide', detail: item.conflict ? 'Potential conflict, checked' : 'No conflict found, checked', since: row.checkedAt ?? row.updatedAt });
    } else if (row.state === 'conflict_check' && !decides) {
      requests.push({ ...item, action: 'Record result', detail: 'Names searched', since: row.updatedAt });
    } else if (row.state === 'submitted' && !decides) {
      requests.push({ ...item, action: 'Check conflicts', detail: 'Received', since: row.createdAt });
    }
  }
  requests.sort((a, b) => (a.since ?? '').localeCompare(b.since ?? ''));

  const people: Waiting[] = [];
  for (const row of invitations) {
    const item = { id: row.id, section: 'people' as const, title: row.email, since: null, conflict: false };
    if (row.status === 'awaiting_approval' && row.approval?.requesterId !== membershipId && can('role.approve_privileged')) {
      people.unshift({ ...item, action: 'Review', detail: `Needs your approval to join as ${row.role.replaceAll('_', ' ')}`, path: '/members?view=approvals' });
    } else if (row.status === 'expired') {
      people.push({ ...item, action: 'Resend', detail: 'Invitation expired before they joined', path: '/members?view=invitations' });
    }
  }
  return [...requests, ...people];
}
