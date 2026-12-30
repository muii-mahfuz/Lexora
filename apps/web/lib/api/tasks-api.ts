import { requestJson } from '../api-client';

export type TaskStatus = 'todo' | 'in_progress' | 'done' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export interface Person { id: string; name: string }

export interface Task {
  id: string;
  matterId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** The calendar day in Dhaka, YYYY-MM-DD. */
  dueOn: string;
  completedAt: string | null;
  createdAt: string;
  assignee: Person;
  creator: Person;
  checklist: Array<{ id: string; text: string; done: boolean }>;
}

export interface TaskInput {
  title: string;
  assigneeId: string;
  dueOn: string;
  priority: TaskPriority;
}

export function createTasksApi(orgId: string, matterId: string) {
  const base = `/api/v1/orgs/${encodeURIComponent(orgId)}/matters/${encodeURIComponent(matterId)}/tasks`;
  const at = (taskId: string, rest = '') => `${base}/${encodeURIComponent(taskId)}${rest}`;
  const send = (method: 'POST' | 'PATCH', url: string, body: unknown) => requestJson<Task>(url, { method, body: JSON.stringify(body) });
  return {
    list: () => requestJson<Task[]>(base),
    create: (input: TaskInput & { checklist: string[] }) => send('POST', base, input),
    update: (taskId: string, input: TaskInput) => send('PATCH', at(taskId), input),
    setStatus: (taskId: string, status: TaskStatus, undo = false) => send('POST', at(taskId, '/status'), { status, undo }),
    addItem: (taskId: string, text: string) => send('POST', at(taskId, '/checklist'), { text }),
    tickItem: (taskId: string, itemId: string, done: boolean) => send('PATCH', at(taskId, `/checklist/${encodeURIComponent(itemId)}`), { done }),
  };
}
