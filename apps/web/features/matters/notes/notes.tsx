'use client';

import { useMutation } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import { FormError } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Field } from '../../../components/ui/field';
import { createNotesApi, type Note } from '../../../lib/api/notes-api';
import { cn } from '../../../lib/cn';
import { useDraft } from '../../../lib/drafts';
import { useFirm } from '../../../lib/firm-context';
import { focusFirstInvalid } from '../../../lib/focus-invalid';
import { formatDateTime, initials } from '../../../lib/format';
import { mentionedIds, splitMentions } from '../../../lib/mentions';
import { firmPath } from '../../../lib/navigation';
import { notify } from '../../../lib/notify';
import { keys, useNotePeople, useSaveInList } from '../../../lib/queries';
import { MentionBox } from './mention-box';

/** Always beside notes, so nobody mistakes them for something a client can read. */
export function InternalLabel() {
  return <span className="inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-[540] text-muted"><Lock className="size-3.5" aria-hidden="true" />Internal</span>;
}

/** The text stays while the reader looks at another tab. It is kept in memory only. */
export function NoteForm({ matterId, taskId = null }: { matterId: string; taskId?: string | null }) {
  const { orgId } = useFirm();
  const save = useSaveInList<Note>(keys.notes(orgId, matterId), (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
  const [draft, update, reset] = useDraft(`${matterId}-note-${taskId ?? 'matter'}`, { body: '' });
  const people = useNotePeople(matterId);
  const [error, setError] = useState<string>();
  const add = useMutation({
    mutationFn: async () => {
      // A saved note cannot be changed, so a name in it is never sent before the names are known.
      const known = people.data ?? (draft.body.includes('@') ? (await people.refetch({ throwOnError: true })).data : undefined) ?? [];
      return createNotesApi(orgId, matterId).create(draft.body.trim(), taskId, mentionedIds(draft.body, known));
    },
    onSuccess: async (saved) => {
      await save(saved);
      const told = saved.mentions.map((person) => person.name);
      notify.done('Note saved', told.length ? `${told.join(', ')} will be told.` : undefined);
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
      <Field label="Write a note" error={error} hint="Clients never see this. A saved note cannot be changed.">{(props) => <MentionBox {...props} rows={taskId ? 3 : 4} maxLength={5000} value={draft.body} people={people.data ?? []} onValue={(body) => update({ body })} />}</Field>
      <Button type="submit" size="sm" className="justify-self-start" loading={add.isPending}>Save note</Button>
    </form>
  );
}

/** `chosen` is the note a notification led to. It is scrolled to and stands out. */
export function NoteList({ notes, showTask = false, chosen }: { notes: Note[]; showTask?: boolean; chosen?: string | null }) {
  const { orgId } = useFirm();
  useEffect(() => { if (chosen) document.getElementById(`note-${chosen}`)?.scrollIntoView({ block: 'center' }); }, [chosen]);
  return (
    <ul aria-label="Notes" className="divide-y">
      {notes.map((note) => (
        <li key={note.id} id={`note-${note.id}`} aria-current={note.id === chosen ? 'true' : undefined} className={cn('flex animate-fade-in gap-3 py-4', note.id === chosen && '-mx-3 rounded-md bg-tint px-3')}>
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-xs font-[600] text-primary">{initials(note.author.name)}</span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2"><span className="font-[560]">{note.author.name}</span><time dateTime={note.createdAt} className="text-sm text-muted">{formatDateTime(note.createdAt)}</time></p>
            {showTask && note.task && <p className="text-sm text-muted">On the task <Link href={firmPath(orgId, `/matters/${note.matterId}/tasks?task=${note.task.id}`)} className="text-primary underline underline-offset-2">{note.task.title}</Link></p>}
            <p className="mt-1 max-w-[70ch] break-words whitespace-pre-wrap">{splitMentions(note.body, note.mentions).map((part, index) => part.person ? <span key={index} className="font-[600] text-primary">{part.text}</span> : part.text)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
