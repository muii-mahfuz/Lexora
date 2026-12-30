import { Input } from '../common/input';
import { isUuid } from '../common/uuid';

export interface NoteInput {
  body: string;
  taskId: string | null;
  mentionIds: string[];
}

export function readNote(body: unknown, requestId: string): NoteInput {
  const input = new Input(body);
  const mentions = input.raw('mentionIds') ?? [];
  const nobody = Array.isArray(mentions) && mentions.length === 0;
  const taskId = input.raw('taskId') ?? null;
  const note = {
    body: input.text('body', 1, 5000, 'Write a note of up to 5,000 characters.'),
    taskId: taskId === null || isUuid(taskId) ? taskId : input.fail('taskId', 'Choose a task from this Matter.', null),
    mentionIds: nobody ? [] : input.ids('mentionIds', 20, 'Mention up to 20 people.'),
  };
  input.check(requestId);
  return note;
}
