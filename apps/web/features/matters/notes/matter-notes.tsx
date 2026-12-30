'use client';

import { LoadError, LoadingRows, Sheet } from '../../../components/shared/page';
import { useMatterWork, useNotes } from '../../../lib/queries';
import { useUrlState } from '../../../lib/use-url-state';
import { InternalLabel, NoteForm, NoteList } from './notes';

export function MatterNotes({ matterId }: { matterId: string }) {
  const { matter, canWork } = useMatterWork(matterId);
  const notes = useNotes(matterId);
  const [params] = useUrlState();
  if (!matter) return null; // MatterFrame shows loading and errors.
  if (notes.isError) return <LoadError error={notes.error} what="notes" onRetry={() => void notes.refetch()} />;
  if (!notes.data) return <LoadingRows label="Loading notes" />;
  return (
    <Sheet title="Notes" action={<InternalLabel />}>
      {canWork && <NoteForm matterId={matterId} />}
      {notes.data.length === 0
        ? <p className={canWork ? 'mt-6 border-t pt-5 text-muted' : 'text-muted'}>No notes yet.{canWork && ' Write down what the team should know, such as what was agreed on the phone.'}</p>
        : <div className={canWork ? 'mt-6 border-t' : undefined}><NoteList notes={notes.data} showTask chosen={params.get('note')} /></div>}
    </Sheet>
  );
}
