'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { createClientsIntakeApi } from './api/intake-api';
import { getMatter, listMatters } from './api/matters-api';
import { createCourtDatesApi } from './api/court-dates-api';
import { createDocumentsApi } from './api/documents-api';
import { createNotesApi } from './api/notes-api';
import { createTasksApi } from './api/tasks-api';
import { listFirmDates, listFirmTasks } from './api/firm-work-api';
import { getTimeline } from './api/timeline-api';
import { listInvitations, listMembers } from './api/people-api';
import { addDays, todayInDhaka } from './due';
import { useFirm } from './firm-context';

// Every key starts with the firm, so one firm's data can never answer for another.
export const keys = {
  clients: (orgId: string) => [orgId, 'clients'] as const,
  intakes: (orgId: string) => [orgId, 'intake'] as const,
  intake: (orgId: string, id: string) => [orgId, 'intake', id] as const,
  matches: (orgId: string, id: string) => [orgId, 'intake', id, 'matches'] as const,
  matters: (orgId: string) => [orgId, 'matters'] as const,
  matter: (orgId: string, id: string) => [orgId, 'matters', id] as const,
  tasks: (orgId: string, matterId: string) => [orgId, 'matters', matterId, 'tasks'] as const,
  cases: (orgId: string, matterId: string) => [orgId, 'matters', matterId, 'cases'] as const,
  events: (orgId: string, matterId: string) => [orgId, 'matters', matterId, 'events'] as const,
  documents: (orgId: string, matterId: string) => [orgId, 'matters', matterId, 'documents'] as const,
  notes: (orgId: string, matterId: string) => [orgId, 'matters', matterId, 'notes'] as const,
  timeline: (orgId: string, matterId: string) => [orgId, 'matters', matterId, 'timeline'] as const,
  notePeople: (orgId: string, matterId: string) => [orgId, 'matters', matterId, 'note-people'] as const,
  notifications: (orgId: string) => [orgId, 'notifications'] as const,
  allTasks: (orgId: string) => [orgId, 'tasks'] as const,
  allDates: (orgId: string) => [orgId, 'events'] as const,
  dates: (orgId: string, from: string, to: string) => [orgId, 'events', from, to] as const,
  members: (orgId: string) => [orgId, 'members'] as const,
  invitations: (orgId: string) => [orgId, 'invitations'] as const,
};

export function useClients() {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.clients(orgId), queryFn: () => createClientsIntakeApi(orgId).listClients(), enabled: can('client.manage') });
}
export function useIntakes() {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.intakes(orgId), queryFn: () => createClientsIntakeApi(orgId).listIntakeRequests(), enabled: can('intake.register') });
}
export function useIntake(id: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.intake(orgId, id), queryFn: () => createClientsIntakeApi(orgId).getIntakeRequest(id) });
}
export function useConflictMatches(id: string, enabled: boolean) {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.matches(orgId, id), queryFn: () => createClientsIntakeApi(orgId).listConflictMatches(id), enabled: enabled && can('intake.conflict_check') });
}
export function useMatters() {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.matters(orgId), queryFn: () => listMatters(orgId), enabled: can('matter.view') });
}
export function useMatter(id: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.matter(orgId, id), queryFn: () => getMatter(orgId, id) });
}
/** The Matter on a page inside it, and whether this person may change what is in it. The server decides again. */
export function useMatterWork(id: string) {
  const { can } = useFirm();
  const { data } = useMatter(id);
  return { matter: data, canWork: Boolean(data) && data?.state !== 'closed' && can('matter.work') };
}
export function useTasks(matterId: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.tasks(orgId, matterId), queryFn: () => createTasksApi(orgId, matterId).list() });
}
export function useCases(matterId: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.cases(orgId, matterId), queryFn: () => createCourtDatesApi(orgId, matterId).listCases() });
}
export function useEvents(matterId: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.events(orgId, matterId), queryFn: () => createCourtDatesApi(orgId, matterId).listEvents() });
}
export function useDocuments(matterId: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.documents(orgId, matterId), queryFn: () => createDocumentsApi(orgId, matterId).list() });
}
/** The notes of a Matter, with those on its tasks. */
export function useNotes(matterId: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.notes(orgId, matterId), queryFn: () => createNotesApi(orgId, matterId).list(), enabled: Boolean(matterId) });
}
/** Open tasks in every Matter this person can open. */
export function useFirmTasks() {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.allTasks(orgId), queryFn: () => listFirmTasks(orgId), enabled: can('matter.view') });
}
/** Court dates in every Matter this person can open, from one day to another. The old days stay on screen while new ones load. */
export function useFirmDates(from: string, to: string) {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.dates(orgId, from, to), queryFn: () => listFirmDates(orgId, from, to), enabled: can('matter.view'), placeholderData: (before, query) => query?.queryKey[0] === orgId ? before : undefined });
}
/** What the Overview and the menu look at: dates that may still wait for a result, and the next two weeks. */
export function useNearDates() {
  const today = todayInDhaka();
  return useFirmDates(addDays(today, -60), addDays(today, 14));
}
/** Always fetched again, because every change in the Matter adds to it. */
export function useTimeline(matterId: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.timeline(orgId, matterId), queryFn: () => getTimeline(orgId, matterId), staleTime: 0 });
}
/** Who can be mentioned in a note of this Matter. */
export function useNotePeople(matterId: string) {
  const { orgId } = useFirm();
  return useQuery({ queryKey: keys.notePeople(orgId, matterId), queryFn: () => createNotesApi(orgId, matterId).people() });
}
/** Puts the record the server returned in place of the old one, so every view of the list agrees at once. */
export function useSaveInList<T extends { id: string }>(key: readonly string[], order: (a: T, b: T) => number) {
  const cache = useQueryClient();
  return async (saved: T) => {
    await cache.cancelQueries({ queryKey: key });
    // Without a list yet, load it again, now with the new record in it.
    if (!cache.getQueryData(key)) return cache.invalidateQueries({ queryKey: key });
    cache.setQueryData<T[]>(key, (now) => now && [...now.filter((row) => row.id !== saved.id), saved].sort(order));
  };
}
export function useMembers() {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.members(orgId), queryFn: () => listMembers(orgId), enabled: can('invitation.manage') });
}
export function useInvitations() {
  const { orgId, can } = useFirm();
  return useQuery({ queryKey: keys.invitations(orgId), queryFn: () => listInvitations(orgId), enabled: can('invitation.manage') });
}
