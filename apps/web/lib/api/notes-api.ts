import { requestJson } from '../api-client';
import type { Person } from './tasks-api';

export interface Note {
  id: string;
  matterId: string;
  body: string;
  createdAt: string;
  author: Person;
  task: { id: string; title: string } | null;
}

export function createNotesApi(orgId: string, matterId: string) {
  const base = `/api/v1/orgs/${encodeURIComponent(orgId)}/matters/${encodeURIComponent(matterId)}/notes`;
  return {
    list: () => requestJson<Note[]>(base),
    create: (body: string, taskId: string | null) => requestJson<Note>(base, { method: 'POST', body: JSON.stringify({ body, taskId }) }),
  };
}
