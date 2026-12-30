'use client';

import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Field, Input, Select, Textarea } from '../../../components/ui/field';
import { Panel } from '../../../components/ui/overlay';
import { ApiClientError } from '../../../lib/api-client';
import type { MatterDetail } from '../../../lib/api/matters-api';
import { createTasksApi, type Task, type TaskPriority } from '../../../lib/api/tasks-api';
import { useDraft } from '../../../lib/drafts';
import { formatDay } from '../../../lib/due';
import { useFirm } from '../../../lib/firm-context';
import { focusFirstInvalid } from '../../../lib/focus-invalid';
import { sentence } from '../../../lib/format';
import { activeTeam } from '../../../lib/matter-team';
import { notify } from '../../../lib/notify';
import { useSaveTask } from './use-task-actions';

const priorities: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
const blank = { title: '', assigneeId: '', dueOn: '', priority: 'medium' as TaskPriority, checklist: '' };

/** Adds a task, or changes the one it is given. */
export function TaskForm({ matter, task, open, onOpenChange }: { matter: MatterDetail; task?: Task; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const save = useSaveTask(matter.id);
  const start = task ? { title: task.title, assigneeId: task.assignee.id, dueOn: task.dueOn, priority: task.priority, checklist: '' } : blank;
  const [form, update, reset] = useDraft(`${matter.id}-task-${task?.id ?? 'new'}`, start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const team = activeTeam(matter.members);
  // Someone who can no longer be chosen stays visible on the task they already have.
  const people = task && !team.some((person) => person.id === task.assignee.id) ? [...team, task.assignee] : team;

  const submitTask = useMutation({
    mutationFn: () => {
      const input = { title: form.title.trim(), assigneeId: form.assigneeId, dueOn: form.dueOn, priority: form.priority };
      const api = createTasksApi(orgId, matter.id);
      return task ? api.update(task.id, input) : api.create({ ...input, checklist: form.checklist.split('\n').map((line) => line.trim()).filter(Boolean) });
    },
    onSuccess: async (saved) => {
      await save(saved);
      notify.done(task ? 'Task saved' : 'Task added', `${saved.title}. ${saved.assignee.name}, due ${formatDay(saved.dueOn)}.`);
      reset();
      onOpenChange(false);
    },
    onError: (error) => { if (error instanceof ApiClientError && error.fields) setErrors(error.fields); },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (form.title.trim().length < 3) found.title = 'Say what needs doing, in 3 characters or more.';
    if (!form.assigneeId) found.assigneeId = 'Choose who will do it.';
    if (!form.dueOn) found.dueOn = 'Choose the day it is due.';
    setErrors(found);
    if (Object.keys(found).length === 0) submitTask.mutate(); else focusFirstInvalid(event.currentTarget);
  }

  return (
    <Panel open={open} onOpenChange={onOpenChange} title={task ? 'Edit task' : 'Add a task'} description={`${matter.number}, ${matter.title}`}
      footer={<><Button variant="ghost" onClick={() => { reset(); setErrors({}); onOpenChange(false); }}>Cancel</Button><Button type="submit" form="task-form" loading={submitTask.isPending}>{task ? 'Save task' : 'Add task'}</Button></>}>
      <form id="task-form" onSubmit={submit} noValidate className="grid gap-5">
        <FormError error={submitTask.error} />
        <Field label="What needs doing" error={errors.title}>{(props) => <Input {...props} maxLength={160} value={form.title} onChange={(event) => update({ title: event.target.value })} />}</Field>
        <Field label="Who will do it" error={errors.assigneeId} hint="Only people on this Matter’s team.">{(props) => <Select {...props} value={form.assigneeId} onChange={(event) => update({ assigneeId: event.target.value })}><option value="">Choose a person</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</Select>}</Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Due on" error={errors.dueOn}>{(props) => <Input {...props} type="date" min="2000-01-01" max="2099-12-31" value={form.dueOn} onChange={(event) => update({ dueOn: event.target.value })} />}</Field>
          <Field label="Priority">{(props) => <Select {...props} value={form.priority} onChange={(event) => update({ priority: event.target.value as TaskPriority })}>{priorities.map((priority) => <option key={priority} value={priority}>{sentence(priority)}</option>)}</Select>}</Field>
        </div>
        {!task && <Field label="Checklist" optional error={errors.checklist} hint="One step per line. You can add more later.">{(props) => <Textarea {...props} rows={4} value={form.checklist} onChange={(event) => update({ checklist: event.target.value })} />}</Field>}
      </form>
    </Panel>
  );
}
