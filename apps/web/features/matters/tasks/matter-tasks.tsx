'use client';

import { Plus } from 'lucide-react';
import { AnimatePresence } from 'motion/react';

import { Empty, ListSheet, LoadError, LoadingRows, NoRows } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Tabs } from '../../../components/ui/tabs';
import type { Task } from '../../../lib/api/tasks-api';
import { useFirm } from '../../../lib/firm-context';
import { useMatterWork, useTasks } from '../../../lib/queries';
import { useUrlState } from '../../../lib/use-url-state';
import { TaskForm } from './task-form';
import { TaskPanel } from './task-panel';
import { TaskRow } from './task-row';
import { isOpen, useTaskStatus } from './use-task-actions';

type View = 'open' | 'mine' | 'done' | 'cancelled';
const nothing: Record<View, string> = { open: 'Nothing left to do', mine: 'You have no open tasks here', done: 'No task is done yet', cancelled: 'No cancelled tasks' };

export function MatterTasks({ matterId }: { matterId: string }) {
  const { firm } = useFirm();
  const { matter, canWork } = useMatterWork(matterId);
  const tasks = useTasks(matterId);
  const change = useTaskStatus(matterId);
  const [params, setParams] = useUrlState();
  if (!matter) return null; // MatterFrame shows loading and errors.
  if (tasks.isError) return <LoadError error={tasks.error} what="tasks" onRetry={() => void tasks.refetch()} />;
  if (!tasks.data) return <LoadingRows label="Loading tasks" />;

  const all = tasks.data;
  const view = (['mine', 'done', 'cancelled'].find((item) => item === params.get('view')) ?? 'open') as View;
  const lists: Record<View, Task[]> = {
    open: all.filter(isOpen),
    mine: all.filter((task) => isOpen(task) && task.assignee.id === firm.membershipId),
    done: all.filter((task) => task.status === 'done').sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')),
    cancelled: all.filter((task) => task.status === 'cancelled'),
  };
  const chosen = all.find((task) => task.id === params.get('task'));
  const editing = params.get('edit') === '1';
  const add = canWork && <Button size="sm" onClick={() => setParams({ new: '1' })}><Plus /> Add task</Button>;
  return (
    <>
      {all.length === 0 ? (
        <Empty title="No tasks yet" action={add}>{canWork ? 'Write down the first thing that needs doing, who will do it and by when.' : 'Tasks added to this Matter will show here.'}</Empty>
      ) : (
        <ListSheet
          filters={<Tabs<View> label="Filter tasks" value={view} onChange={(next) => setParams({ view: next === 'open' ? null : next })} items={[
            { value: 'open', label: 'Open', count: lists.open.length },
            { value: 'mine', label: 'Mine', count: lists.mine.length },
            { value: 'done', label: 'Done', count: lists.done.length },
            { value: 'cancelled', label: 'Cancelled', count: lists.cancelled.length },
          ]} />}
          search={add}>
          {lists[view].length === 0 ? <NoRows title={nothing[view]} /> : (
            <ul aria-label="Tasks">
              <AnimatePresence initial={false}>
                {lists[view].map((task) => (
                  <TaskRow key={task.id} task={task} canWork={canWork} busy={change.isPending && change.variables.task.id === task.id}
                    open={() => setParams({ task: task.id }, { push: true })}
                    onToggle={() => change.mutate({ task, status: task.status === 'done' ? 'todo' : 'done' })} />
                ))}
              </AnimatePresence>
            </ul>
          )}
        </ListSheet>
      )}
      <TaskPanel task={editing ? undefined : chosen} canWork={canWork} onClose={() => setParams({ task: null })} onEdit={() => setParams({ edit: '1' })} />
      {canWork && <TaskForm key={editing ? chosen?.id : 'new'} matter={matter} task={editing ? chosen : undefined} open={params.get('new') === '1' || (editing && Boolean(chosen))} onOpenChange={(open) => { if (!open) setParams({ new: null, edit: null }); }} />}
    </>
  );
}
