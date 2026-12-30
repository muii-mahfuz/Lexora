import { Archive, Briefcase, CalendarCheck, CalendarPlus, CalendarX, CircleCheck, FilePlus, Files, ListPlus, Scale, StickyNote, type LucideIcon } from 'lucide-react';
import Link from 'next/link';

import type { TimelineEntry, TimelineKind } from '../../../lib/api/timeline-api';
import { formatClock, formatMoment } from '../../../lib/due';
import { useFirm } from '../../../lib/firm-context';
import { formatRelative } from '../../../lib/format';
import { firmPath } from '../../../lib/navigation';

export type TimelineGroup = 'documents' | 'tasks' | 'dates' | 'notes';

/** Each kind of entry has an icon and words of its own, and a place where the record opens. */
const kinds: Record<TimelineKind, { label: string; icon: LucideIcon; group?: TimelineGroup; path: (id: string) => string }> = {
  matter_opened: { label: 'Matter opened', icon: Briefcase, path: () => '' },
  case_added: { label: 'Case added', icon: Scale, group: 'dates', path: () => '/court-dates' },
  task_added: { label: 'Task added', icon: ListPlus, group: 'tasks', path: (id) => `/tasks?task=${id}` },
  task_done: { label: 'Task done', icon: CircleCheck, group: 'tasks', path: (id) => `/tasks?task=${id}` },
  event_added: { label: 'Court date added', icon: CalendarPlus, group: 'dates', path: (id) => `/court-dates?date=${id}` },
  event_completed: { label: 'Took place', icon: CalendarCheck, group: 'dates', path: (id) => `/court-dates?date=${id}` },
  event_missed: { label: 'Missed', icon: CalendarX, group: 'dates', path: (id) => `/court-dates?date=${id}` },
  document_added: { label: 'Document added', icon: FilePlus, group: 'documents', path: (id) => `/documents?document=${id}` },
  version_added: { label: 'New version added', icon: Files, group: 'documents', path: (id) => `/documents?document=${id}` },
  document_archived: { label: 'Document archived', icon: Archive, group: 'documents', path: (id) => `/documents?view=archived&document=${id}` },
  note_added: { label: 'Note written', icon: StickyNote, group: 'notes', path: (id) => `/notes?note=${id}` },
};
export const groupOf = (entry: TimelineEntry) => kinds[entry.kind].group;

/** `relative` is for a short list without day headings. */
export function TimelineRow({ matterId, entry, relative = false }: { matterId: string; entry: TimelineEntry; relative?: boolean }) {
  const { orgId } = useFirm();
  const { label, icon: Icon, path } = kinds[entry.kind];
  const what = [entry.by ? `${label} by ${entry.by}` : label, entry.kind === 'event_added' && entry.startsAt && `for ${formatMoment(entry.startsAt)}`].filter(Boolean).join(', ');
  return (
    <li className="relative flex items-start gap-3.5 border-t px-5 py-3.5 transition-colors duration-120 hover:bg-sunken max-md:px-4">
      <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{what}</p>
        <Link href={firmPath(orgId, `/matters/${matterId}${path(entry.targetId)}`)} className="line-clamp-3 rounded-sm font-[540] break-words outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">{entry.title}</Link>
      </div>
      <time dateTime={entry.at} className="shrink-0 text-sm text-muted tabular-nums">{relative ? formatRelative(entry.at) : formatClock(entry.at)}</time>
    </li>
  );
}
