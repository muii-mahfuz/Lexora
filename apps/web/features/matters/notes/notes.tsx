'use client';

import { useMutation } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { FormError } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Field, Textarea } from '../../../components/ui/field';
import { createNotesApi, type Note } from '../../../lib/api/notes-api';
import { useDraft } from '../../../lib/drafts';
import { useFirm } from '../../../lib/firm-context';
import { focusFirstInvalid } from '../../../lib/focus-invalid';
import { formatDateTime, initials } from '../../../lib/format';
import { firmPath } from '../../../lib/navigation';
import { notify } from '../../../lib/notify';
import { keys, useSaveInList } from '../../../lib/queries';

/** Always beside notes, so nobody mistakes them for something a client can read. */
export function InternalLabel() {
  return <span className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-[540] text-muted"><Lock className="size-3.5" aria-hidden="true" />Internal</span>;
}

/** The text stays while the reader looks at another tab. It is kept in memory only. */
export function NoteForm({ matterId, taskId = null }: { matterId: string; taskId?: string | null }) {
  const { orgId } = useFirm();
  const save = useSaveInList<Note>(keys.notes(orgId, matterId), (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const [draft, update, reset] = useDraft(`${matterId}-note-${taskId ?? 'matter'}`, { body: '' });
  const [error, setError] = useState<string>();
  const add = useMutation({
    mutationFn: () => createNotesApi(orgId, matterId).create(draft.body.trim(), taskId),
    onSuccess: async (saved) => {
      await save(saved);
      notify.done('Note saved');
      reset();
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = draft.body.trim() ? undefined : 'Write something first.';
    setError(found);
    if (found) focusFirstInvalid(event.currentTarget); else add.mutate();
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-3">
      <FormError error={add.error} />
      <Field label="Write a note" error={error} hint="Clients never see this. A saved note cannot be changed.">{(props) => <Textarea {...props} rows={taskId ? 3 : 4} maxLength={5000} value={draft.body} onChange={(event) => update({ body: event.target.value })} />}</Field>
      <Button type="submit" size="sm" className="justify-self-start" loading={add.isPending}>Save note</Button>
    </form>
  );
}

export function NoteList({ notes, showTask = false }: { notes: Note[]; showTask?: boolean }) {
  const { orgId } = useFirm();
  return (
    <ul aria-label="Notes" className="divide-y">
      {notes.map((note) => (
        <li key={note.id} className="flex animate-fade-in gap-3 py-4">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-xs font-[600] text-primary">{initials(note.author.name)}</span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2"><span className="font-[560]">{note.author.name}</span><time dateTime={note.createdAt} className="text-sm text-muted">{formatDateTime(note.createdAt)}</time></p>
            {showTask && note.task && <p className="text-sm text-muted">On the task <Link href={firmPath(orgId, `/matters/${note.matterId}/tasks?task=${note.task.id}`)} className="text-primary underline underline-offset-2">{note.task.title}</Link></p>}
            <p className="mt-1 max-w-[70ch] break-words whitespace-pre-wrap">{note.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
