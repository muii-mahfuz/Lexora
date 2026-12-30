'use client';

import { useMutation } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Due } from '../../../components/shared/due';
import { Facts, FormError } from '../../../components/shared/page';
import { Status } from '../../../components/shared/status';
import { Button } from '../../../components/ui/button';
import { Field, Input, Select } from '../../../components/ui/field';
import { Panel } from '../../../components/ui/overlay';
import { createTasksApi, type Task, type TaskStatus } from '../../../lib/api/tasks-api';
import { cn } from '../../../lib/cn';
import { daysUntil, formatDay } from '../../../lib/due';
import { useFirm } from '../../../lib/firm-context';
import { formatDate, sentence } from '../../../lib/format';
import { useNotes } from '../../../lib/queries';
import { InternalLabel, NoteForm, NoteList } from '../notes/notes';
import { taskStatusLabel, useSaveTask, useTaskStatus } from './use-task-actions';

const statuses: TaskStatus[] = ['todo', 'in_progress', 'done', 'cancelled'];

function Checklist({ task, canWork }: { task: Task; canWork: boolean }) {
  const { orgId } = useFirm();
  const save = useSaveTask(task.matterId);
  const api = createTasksApi(orgId, task.matterId);
  const [text, setText] = useState('');
  const tick = useMutation({ mutationFn: ({ id, done }: { id: string; done: boolean }) => api.tickItem(task.id, id, done), onSuccess: save });
  const add = useMutation({ mutationFn: () => api.addItem(task.id, text.trim()), onSuccess: async (saved) => { await save(saved); setText(''); } });
  const done = task.checklist.filter((item) => item.done).length;
  if (!canWork && task.checklist.length === 0) return null;
  return (
    <section aria-labelledby="checklist-title">
      <div className="flex items-baseline justify-between gap-4">
        <h3 id="checklist-title" className="type-title">Checklist</h3>
        {task.checklist.length > 0 && <span className="text-sm text-muted">{done} of {task.checklist.length} done</span>}
      </div>
      <FormError error={tick.error ?? add.error} />
      <ul className="mt-1">
        {task.checklist.map((item) => {
          const checked = tick.isPending && tick.variables.id === item.id ? tick.variables.done : item.done;
          return (
            <li key={item.id}>
              <label className={cn('flex min-h-10 items-start gap-3 py-2.5 max-md:min-h-11', canWork && 'cursor-pointer')}>
                <input type="checkbox" checked={checked} disabled={!canWork || tick.isPending} onChange={(event) => tick.mutate({ id: item.id, done: event.target.checked })} className="mt-0.5 size-[18px] shrink-0 accent-primary" />
                <span className={cn('min-w-0 break-words', checked && 'text-muted line-through')}>{item.text}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {canWork && (
        <form className="mt-2 flex items-end gap-2" onSubmit={(event: FormEvent) => { event.preventDefault(); if (text.trim()) add.mutate(); }}>
          <Field label="Add a step" className="min-w-0 flex-1">{(props) => <Input {...props} maxLength={200} value={text} onChange={(event) => setText(event.target.value)} />}</Field>
          <Button type="submit" variant="secondary" disabled={!text.trim()} loading={add.isPending}><Plus /> Add</Button>
        </form>
      )}
    </section>
  );
}

function TaskNotes({ task, canWork }: { task: Task; canWork: boolean }) {
  const notes = useNotes(task.matterId);
  const own = notes.data?.filter((note) => note.task?.id === task.id) ?? [];
  if (!canWork && notes.data && own.length === 0) return null;
  return (
    <section aria-labelledby="task-notes-title" className="border-t pt-6">
      <div className="mb-3 flex items-center justify-between gap-4"><h3 id="task-notes-title" className="type-title">Notes</h3><InternalLabel /></div>
      <FormError error={notes.error} />
      {canWork && <NoteForm key={task.id} matterId={task.matterId} taskId={task.id} />}
      {own.length > 0 && <div className="mt-3"><NoteList notes={own} /></div>}
    </section>
  );
}

export function TaskPanel({ task, canWork, onClose, onEdit }: { task: Task | undefined; canWork: boolean; onClose: () => void; onEdit: () => void }) {
  const change = useTaskStatus(task?.matterId ?? '');
  // Keeps the last task on screen while the panel slides away.
  const [last, setLast] = useState(task);
  if (task && task !== last) setLast(task);
  const shown = task ?? last;
  if (!shown) return null;
  const open = shown.status === 'todo' || shown.status === 'in_progress';
  return (
    <Panel reading open={Boolean(task)} onOpenChange={(next) => { if (!next) onClose(); }} title={shown.title} description={`Added by ${shown.creator.name} on ${formatDate(shown.createdAt)}`}
      footer={canWork ? <><span /><Button variant="secondary" onClick={onEdit}><Pencil /> Edit task</Button></> : undefined}>
      <div className="grid gap-7">
        <Facts className="grid-cols-2 gap-x-6" items={[
          { label: 'Who will do it', value: shown.assignee.name },
          { label: 'Due', value: open ? <span className="grid"><Due day={shown.dueOn} />{daysUntil(shown.dueOn) < 2 && formatDay(shown.dueOn)}</span> : formatDay(shown.dueOn) },
          { label: 'Priority', value: sentence(shown.priority) },
          !canWork && { label: 'Status', value: <Status value={shown.status} /> },
          Boolean(shown.completedAt) && { label: 'Done on', value: formatDate(shown.completedAt!) },
        ]} />
        {canWork && (
          <Field label="Status" hint="Saved as soon as you change it.">{(props) => (
            <Select {...props} value={change.isPending ? change.variables.status : shown.status} disabled={change.isPending} onChange={(event) => change.mutate({ task: shown, status: event.target.value as TaskStatus })}>
              {statuses.map((status) => <option key={status} value={status}>{taskStatusLabel(status)}</option>)}
            </Select>
          )}</Field>
        )}
        <Checklist task={shown} canWork={canWork} />
        <TaskNotes task={shown} canWork={canWork} />
      </div>
    </Panel>
  );
}
