'use client';

import type { FirmTask } from '../../lib/api/firm-work-api';
import { useFirm } from '../../lib/firm-context';
import { firmPath } from '../../lib/navigation';
import { TaskRow } from '../matters/tasks/task-row';
import { useTaskStatus } from '../matters/tasks/use-task-actions';

/** A task outside its Matter. It can be ticked off here; everything else happens inside the Matter. */
export function FirmTaskRow({ task }: { task: FirmTask }) {
  const { orgId, can } = useFirm();
  const change = useTaskStatus(task.matter.id);
  return <TaskRow task={task} matter={task.matter.title} canWork={can('matter.work')} busy={change.isPending} open={firmPath(orgId, `/matters/${task.matter.id}/tasks?task=${task.id}`)} onToggle={() => change.mutate({ task, status: 'done' })} />;
}
