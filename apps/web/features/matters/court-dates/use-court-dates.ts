'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Gavel, Hourglass, Users, type LucideIcon } from 'lucide-react';

import { createCourtDatesApi, type CourtCase, type CourtDate, type EventKind, type EventStatus } from '../../../lib/api/court-dates-api';
import { useFirm } from '../../../lib/firm-context';
import { sentence } from '../../../lib/format';
import { notify } from '../../../lib/notify';
import { keys, useSaveInList } from '../../../lib/queries';

export const kindIcons: Record<EventKind, LucideIcon> = { hearing: Gavel, meeting: Users, deadline: Hourglass };

export function useSaveEvent(matterId: string) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const save = useSaveInList<CourtDate>(keys.events(orgId, matterId), (a, b) => a.startsAt.localeCompare(b.startsAt) || a.createdAt.localeCompare(b.createdAt));
  return async (saved: CourtDate) => {
    await save(saved);
    void cache.invalidateQueries({ queryKey: keys.allDates(orgId) });
  };
}

export function useSaveCase(matterId: string) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const save = useSaveInList<CourtCase>(keys.cases(orgId, matterId), (a, b) => a.status.localeCompare(b.status) || a.createdAt.localeCompare(b.createdAt));
  return async (saved: CourtCase) => {
    await save(saved);
    // Dates show the name and court of their case.
    await cache.invalidateQueries({ queryKey: keys.events(orgId, matterId) });
  };
}

export function useEventStatus(matterId: string) {
  const { orgId } = useFirm();
  const save = useSaveEvent(matterId);
  const change = useMutation({
    mutationFn: ({ event, status }: { event: CourtDate; status: EventStatus; undoing?: boolean }) => createCourtDatesApi(orgId, matterId).setEventStatus(event.id, status),
    onSuccess: async (saved, { event, status, undoing }) => {
      await save(saved);
      if (undoing) notify.done(`Back to “${sentence(status)}”`, event.title);
      else notify.undoable(`Marked “${sentence(status)}”`, event.title, () => change.mutate({ event: saved, status: event.status, undoing: true }));
    },
    onError: (error) => notify.failed(error, 'The date was not changed'),
  });
  return change;
}
