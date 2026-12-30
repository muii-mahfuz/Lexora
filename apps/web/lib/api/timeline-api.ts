import { requestJson } from '../api-client';

export type TimelineKind =
  | 'matter_opened' | 'case_added'
  | 'task_added' | 'task_done'
  | 'event_added' | 'event_completed' | 'event_missed'
  | 'document_added' | 'version_added' | 'document_archived'
  | 'note_added';

export interface TimelineEntry {
  id: string;
  kind: TimelineKind;
  at: string;
  by: string | null;
  title: string;
  targetId: string;
  startsAt: string | null;
}

/** Newest first. */
export function getTimeline(orgId: string, matterId: string): Promise<TimelineEntry[]> {
  return requestJson(`/api/v1/orgs/${encodeURIComponent(orgId)}/matters/${encodeURIComponent(matterId)}/timeline`);
}
