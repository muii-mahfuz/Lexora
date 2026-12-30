import { requestJson } from '../api-client';
import type { CourtDate } from './court-dates-api';
import type { Task } from './tasks-api';

export interface MatterName { id: string; number: string; title: string }
export type FirmTask = Task & { matter: MatterName };
export type FirmDate = CourtDate & { matter: MatterName };

const at = (orgId: string, path: string) => `/api/v1/orgs/${encodeURIComponent(orgId)}/${path}`;

/** Open tasks of every Matter this person can open, by due day. */
export const listFirmTasks = (orgId: string) => requestJson<FirmTask[]>(at(orgId, 'tasks'));

/** Court dates in whole days on the calendar in Dhaka, YYYY-MM-DD. */
export const listFirmDates = (orgId: string, from: string, to: string) => requestJson<FirmDate[]>(at(orgId, `events?${new URLSearchParams({ from, to }).toString()}`));
