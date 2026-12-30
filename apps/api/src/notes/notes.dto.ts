import { Input } from '../common/input';
import { isUuid } from '../common/uuid';

export interface NoteInput {
  body: string;
  taskId: string | null;
}

export function readNote(body: unknown, requestId: string): NoteInput {
  const input = new Input(body);
  const taskId = input.raw('taskId') ?? null;
  const note = {
    body: input.text('body', 1, 5000, 'Write a note of up to 5,000 characters.'),
    taskId: taskId === null || isUuid(taskId) ? taskId : input.fail('taskId', 'Choose a task from this Matter.', null),
  };
  input.check(requestId);
  return note;
}
