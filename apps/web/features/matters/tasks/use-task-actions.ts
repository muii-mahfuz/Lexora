'use client';

import { useMutation } from '@tanstack/react-query';

import { createTasksApi, type Task, type TaskStatus } from '../../../lib/api/tasks-api';
import { useFirm } from '../../../lib/firm-context';
import { sentence } from '../../../lib/format';
import { notify } from '../../../lib/notify';
import { keys, useSaveInList } from '../../../lib/queries';

export const taskStatusLabel = (status: TaskStatus) => (status === 'todo' ? 'To do' : sentence(status));

export function useSaveTask(matterId: string) {
  const { orgId } = useFirm();
  return useSaveInList<Task>(keys.tasks(orgId, matterId), (a, b) => a.dueOn.localeCompare(b.dueOn) || a.createdAt.localeCompare(b.createdAt));
}

export function useTaskStatus(matterId: string) {
  const { orgId } = useFirm();
  const save = useSaveTask(matterId);
  const change = useMutation({
    mutationFn: ({ task, status, undoing }: { task: Task; status: TaskStatus; undoing?: boolean }) => createTasksApi(orgId, matterId).setStatus(task.id, status, undoing),
    onSuccess: async (saved, { task, status, undoing }) => {
      await save(saved);
      if (undoing) notify.done(`Back to “${taskStatusLabel(status)}”`, task.title);
      else notify.undoable(status === 'done' ? 'Task done' : `Moved to “${taskStatusLabel(status)}”`, task.title, () => change.mutate({ task: saved, status: task.status, undoing: true }));
    },
    onError: (error) => notify.failed(error, 'The task was not changed'),
  });
  return change;
}
