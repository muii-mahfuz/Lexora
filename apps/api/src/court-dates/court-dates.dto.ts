import type { CaseStatus, EventKind, EventStatus } from '@prisma/client';

import { dhakaTime, endOfDhakaDay } from '../common/dhaka';
import { Input } from '../common/input';
import { isUuid } from '../common/uuid';

export const CASE_STATUSES: readonly CaseStatus[] = ['active', 'closed'];
export const EVENT_KINDS: readonly EventKind[] = ['hearing', 'meeting', 'deadline'];
export const EVENT_STATUSES: readonly EventStatus[] = ['scheduled', 'completed', 'missed', 'cancelled'];
const MAX_RESPONSIBLE = 20;

export interface CaseInput {
  title: string;
  court: string;
  caseNumber: string;
}

export interface EventInput {
  title: string;
  caseId: string | null;
  startsAt: Date;
  responsibleIds: string[];
}

function readCase(input: Input): CaseInput {
  return {
    title: input.text('title', 3, 160, 'Write the name of the case, in 3 to 160 characters.'),
    court: input.text('court', 2, 160, 'Write the name of the court, in 2 to 160 characters.'),
    caseNumber: input.text('caseNumber', 1, 80, 'Write the case number, in 1 to 80 characters.'),
  };
}

function readEvent(input: Input): EventInput {
  const date = input.text('date', 10, 10, 'Choose the day.');
  const time = input.text('time', 5, 5, 'Choose the time.');
  const startsAt = dhakaTime(date, time);
  if (!startsAt) {
    if (endOfDhakaDay(date)) input.fail('time', 'Choose the time.', null);
    else input.fail('date', 'Choose the day.', null);
  }
  const caseId = input.raw('caseId') ?? null;
  return {
    title: input.text('title', 3, 160, 'Say what it is about, in 3 to 160 characters.'),
    caseId: caseId === null || isUuid(caseId) ? caseId : input.fail('caseId', 'Choose a case from this Matter.', null),
    startsAt: startsAt ?? new Date(0),
    responsibleIds: input.ids('responsibleIds', MAX_RESPONSIBLE, 'Choose at least one person who will handle it.'),
  };
}

function read<T>(body: unknown, requestId: string, fields: (input: Input) => T): T {
  const input = new Input(body);
  const value = fields(input);
  input.check(requestId);
  return value;
}

export const readNewCase = (body: unknown, requestId: string): CaseInput => read(body, requestId, readCase);

export const readCaseChange = (body: unknown, requestId: string): CaseInput & { status: CaseStatus } =>
  read(body, requestId, (input) => ({ ...readCase(input), status: input.choice('status', CASE_STATUSES, 'Choose a status.') }));

export const readNewEvent = (body: unknown, requestId: string): EventInput & { kind: EventKind } =>
  read(body, requestId, (input) => ({ ...readEvent(input), kind: input.choice('kind', EVENT_KINDS, 'Choose what kind of date it is.') }));

/** The kind stays as it was. A wrong kind is cancelled and added again, so the record stays honest. */
export const readEventChange = (body: unknown, requestId: string): EventInput => read(body, requestId, readEvent);

export const readEventStatus = (body: unknown, requestId: string): EventStatus =>
  read(body, requestId, (input) => input.choice('status', EVENT_STATUSES, 'Choose a status.'));

const MAX_DAYS = 100;

/** Whole days in Dhaka, from the first to the last. */
export const readDays = (query: unknown, requestId: string): { from: Date; to: Date } => read(query, requestId, (input) => {
  const day = (field: string) => { const value = input.raw(field); return typeof value === 'string' ? value : ''; };
  const from = dhakaTime(day('from'), '00:00') ?? input.fail('from', 'Choose a real first day.', new Date(0));
  const to = endOfDhakaDay(day('to')) ?? input.fail('to', 'Choose a real last day.', new Date(0));
  const days = (to.getTime() - from.getTime()) / 86_400_000;
  if (days < 0 || days > MAX_DAYS) input.fail('to', `Choose a last day up to ${MAX_DAYS} days after the first.`, null);
  return { from, to };
});
