import type { TaskPriority, TaskStatus } from '@prisma/client';

import { endOfDhakaDay } from '../common/dhaka';
import { Input } from '../common/input';

export const TASK_STATUSES: readonly TaskStatus[] = ['todo', 'in_progress', 'done', 'cancelled'];
export const TASK_PRIORITIES: readonly TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
export const MAX_CHECKLIST = 50;

export interface TaskInput {
  title: string;
  assigneeId: string;
  dueAt: Date;
  priority: TaskPriority;
}

function readTask(input: Input): TaskInput {
  return {
    title: input.text('title', 3, 160, 'Say what needs doing, in 3 to 160 characters.'),
    assigneeId: input.id('assigneeId', 'Choose who will do it.'),
    dueAt: endOfDhakaDay(input.text('dueOn', 10, 10, 'Choose the day it is due.')) ?? input.fail('dueOn', 'Choose the day it is due.', new Date()),
    priority: input.choice('priority', TASK_PRIORITIES, 'Choose a priority.'),
  };
}

export function readNewTask(body: unknown, requestId: string): TaskInput & { checklist: string[] } {
  const input = new Input(body);
  const task = { ...readTask(input), checklist: input.texts('checklist', MAX_CHECKLIST, 200, `Use up to ${MAX_CHECKLIST} checklist items of 1 to 200 characters.`) };
  input.check(requestId);
  return task;
}

export function readTaskChange(body: unknown, requestId: string): TaskInput {
  const input = new Input(body);
  const task = readTask(input);
  input.check(requestId);
  return task;
}

/** `undo` takes back a change made a moment ago, so a finished task keeps the time it was really finished. */
export function readTaskStatus(body: unknown, requestId: string): { status: TaskStatus; undo: boolean } {
  const input = new Input(body);
  const change = {
    status: input.choice('status', TASK_STATUSES, 'Choose a status.'),
    undo: input.raw('undo') === undefined ? false : input.flag('undo', 'Say whether this takes back a change.'),
  };
  input.check(requestId);
  return change;
}

export function readChecklistText(body: unknown, requestId: string): string {
  const input = new Input(body);
  const text = input.text('text', 1, 200, 'Write a checklist item of 1 to 200 characters.');
  input.check(requestId);
  return text;
}

export function readChecklistDone(body: unknown, requestId: string): boolean {
  const input = new Input(body);
  const done = input.flag('done', 'Say whether the item is done.');
  input.check(requestId);
  return done;
}
