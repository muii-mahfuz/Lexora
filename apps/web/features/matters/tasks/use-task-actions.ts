'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { FirmTask } from '../../../lib/api/firm-work-api';
import { createTasksApi, type Task, type TaskStatus } from '../../../lib/api/tasks-api';
import { useFirm } from '../../../lib/firm-context';
import { sentence } from '../../../lib/format';
import { notify } from '../../../lib/notify';
import { keys, useSaveInList } from '../../../lib/queries';

export const taskStatusLabel = (status: TaskStatus) => (status === 'todo' ? 'To do' : sentence(status));

export const isOpen = (task: Task) => task.status === 'todo' || task.status === 'in_progress';

export function useSaveTask(matterId: string) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const save = useSaveInList<Task>(keys.tasks(orgId, matterId), (a, b) => a.dueOn.localeCompare(b.dueOn) || a.createdAt.localeCompare(b.createdAt));
  return async (saved: Task) => {
    await save(saved);
    // A finished task leaves the firm-wide list at once, before the server is asked again.
    cache.setQueryData<FirmTask[]>(keys.allTasks(orgId), (now) => now?.flatMap((row) => row.id !== saved.id ? [row] : isOpen(saved) ? [{ ...row, ...saved }] : []));
    void cache.invalidateQueries({ queryKey: keys.allTasks(orgId) });
  };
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
