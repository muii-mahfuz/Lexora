import { requestJson } from '../api-client';
import type { Person } from './tasks-api';

export type CaseStatus = 'active' | 'closed';
export type EventKind = 'hearing' | 'meeting' | 'deadline';
export type EventStatus = 'scheduled' | 'completed' | 'missed' | 'cancelled';

export interface CaseInput {
  title: string;
  court: string;
  caseNumber: string;
}
export interface CourtCase extends CaseInput {
  id: string;
  matterId: string;
  status: CaseStatus;
  createdAt: string;
}
export interface CourtDate {
  id: string;
  matterId: string;
  kind: EventKind;
  title: string;
  startsAt: string;
  status: EventStatus;
  createdAt: string;
  case: (CaseInput & { id: string }) | null;
  creator: Person;
  responsible: Person[];
}
export interface EventInput {
  title: string;
  caseId: string | null;
  /** YYYY-MM-DD and HH:MM on a clock in Dhaka. */
  date: string;
  time: string;
  responsibleIds: string[];
}

export function createCourtDatesApi(orgId: string, matterId: string) {
  const base = `/api/v1/orgs/${encodeURIComponent(orgId)}/matters/${encodeURIComponent(matterId)}`;
  const send = <T>(method: 'POST' | 'PATCH', path: string, body: unknown) => requestJson<T>(base + path, { method, body: JSON.stringify(body) });
  return {
    listCases: () => requestJson<CourtCase[]>(`${base}/cases`),
    addCase: (input: CaseInput) => send<CourtCase>('POST', '/cases', input),
    updateCase: (id: string, input: CaseInput & { status: CaseStatus }) => send<CourtCase>('PATCH', `/cases/${encodeURIComponent(id)}`, input),
    listEvents: () => requestJson<CourtDate[]>(`${base}/events`),
    addEvent: (input: EventInput & { kind: EventKind }) => send<CourtDate>('POST', '/events', input),
    updateEvent: (id: string, input: EventInput) => send<CourtDate>('PATCH', `/events/${encodeURIComponent(id)}`, input),
    setEventStatus: (id: string, status: EventStatus) => send<CourtDate>('POST', `/events/${encodeURIComponent(id)}/status`, { status }),
  };
}
