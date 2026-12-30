'use client';

import { ArrowUp, Check, ListChecks, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

import { Due } from '../../../components/shared/due';
import { Empty, ListSheet, LoadError, LoadingRows, NoRows } from '../../../components/shared/page';
import { Status } from '../../../components/shared/status';
import { Button } from '../../../components/ui/button';
import { Tabs } from '../../../components/ui/tabs';
import type { Task } from '../../../lib/api/tasks-api';
import { cn } from '../../../lib/cn';
import { useFirm } from '../../../lib/firm-context';
import { formatDate, sentence } from '../../../lib/format';
import { useMatterWork, useTasks } from '../../../lib/queries';
import { useUrlState } from '../../../lib/use-url-state';
import { TaskForm } from './task-form';
import { TaskPanel } from './task-panel';
import { useTaskStatus } from './use-task-actions';

type View = 'open' | 'mine' | 'done' | 'cancelled';
const isOpen = (task: Task) => task.status === 'todo' || task.status === 'in_progress';
const nothing: Record<View, string> = { open: 'Nothing left to do', mine: 'You have no open tasks here', done: 'No task is done yet', cancelled: 'No cancelled tasks' };

function TaskRow({ task, canWork, busy, onOpen, onToggle }: { task: Task; canWork: boolean; busy: boolean; onOpen: () => void; onToggle: () => void }) {
  const done = task.status === 'done';
  const steps = task.checklist.length;
  return (
    <motion.li layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }}
      className="relative flex items-start gap-1 overflow-clip border-t pr-5 pl-2 transition-colors duration-120 hover:bg-sunken max-md:pr-4">
      {canWork && task.status !== 'cancelled' ? (
        <button type="button" role="checkbox" aria-checked={done} aria-label={`Done: ${task.title}`} disabled={busy} onClick={onToggle}
          className="group relative z-10 grid size-11 shrink-0 place-items-center self-center rounded-full disabled:opacity-50">
          <span className={cn('grid size-5.5 place-items-center rounded-full border-2 transition-colors duration-120', done ? 'border-primary bg-primary text-on-primary' : 'border-control text-transparent group-hover:border-primary group-hover:text-primary')}><Check className="size-3.5" strokeWidth={3} aria-hidden="true" /></span>
        </button>
      ) : <span className="w-3 shrink-0" />}
      <div className="flex min-w-0 flex-1 items-center gap-x-6 gap-y-1.5 py-3.5 max-md:flex-col max-md:items-start">
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className={cn('rounded-sm text-left font-[560] break-words outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary', !isOpen(task) && 'font-[440] text-muted')}>{task.title}</button>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span>{task.assignee.name}</span>
            {(task.priority === 'high' || task.priority === 'urgent') && isOpen(task) && <span className="inline-flex items-center gap-1 text-ink"><ArrowUp className="size-3.5" aria-hidden="true" />{sentence(task.priority)} priority</span>}
            {steps > 0 && <span className="inline-flex items-center gap-1.5"><ListChecks className="size-4" aria-hidden="true" />{task.checklist.filter((item) => item.done).length} of {steps}<span className="sr-only"> steps done</span></span>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4 text-sm">
          {task.status === 'in_progress' && <Status value="in_progress" />}
          {isOpen(task) ? <Due day={task.dueOn} /> : <span className="text-muted">{task.completedAt ? `Done ${formatDate(task.completedAt)}` : 'Cancelled'}</span>}
        </div>
      </div>
    </motion.li>
  );
}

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
                    onOpen={() => setParams({ task: task.id }, { push: true })}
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
