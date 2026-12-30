'use client';

import { CircleAlert, CircleCheck, FileUp, RefreshCw, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { Button } from '../../../components/ui/button';
import { Panel } from '../../../components/ui/overlay';
import { createDocumentsApi, type DocumentCategory, type MatterDocument } from '../../../lib/api/documents-api';
import type { MatterDetail } from '../../../lib/api/matters-api';
import { cn } from '../../../lib/cn';
import { FILE_ACCEPT, FILE_RULE, fileProblem, nameWithoutEnding, putFile, readTags } from '../../../lib/files';
import { useFirm } from '../../../lib/firm-context';
import { focusFirstInvalid } from '../../../lib/focus-invalid';
import { formatSize } from '../../../lib/format';
import { notify } from '../../../lib/notify';
import { checkLabels, DocumentFields, type DocumentLabels } from './document-fields';
import { useSaveDocument } from './use-documents';

interface Item {
  id: number;
  file: File;
  state: 'ready' | 'sending' | 'checking' | 'done' | 'failed' | 'refused';
  /** How much has been sent, from 0 to 1. */
  sent: number;
  error?: string;
}

function FileRow({ item, busy, onRetry, onRemove }: { item: Item; busy: boolean; onRetry: () => void; onRemove: () => void }) {
  const { file, state, sent, error } = item;
  const moving = state === 'sending' || state === 'checking';
  const percent = Math.round(sent * 100);
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-[560] break-words">{file.name}</p>
          <p className="text-sm text-muted">{state === 'sending' ? `${percent}% of ${formatSize(file.size)}` : state === 'checking' ? 'Checking the file' : formatSize(file.size)}</p>
        </div>
        {state === 'done' && <span className="inline-flex h-9 items-center gap-1.5 text-sm font-[560] text-primary"><CircleCheck className="size-4" aria-hidden="true" />Uploaded</span>}
        {state === 'failed' && <Button size="sm" variant="secondary" disabled={busy} onClick={onRetry}><RefreshCw /> Retry</Button>}
        {!moving && state !== 'done' && <Button size="icon" variant="ghost" className="-mt-0.5" disabled={busy} aria-label={`Remove ${file.name}`} onClick={onRemove}><X /></Button>}
      </div>
      {moving && (
        <div role="progressbar" aria-label={`Uploading ${file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full origin-left rounded-full bg-primary transition-transform duration-200" style={{ transform: `scaleX(${Math.max(sent, 0.02)})` }} />
        </div>
      )}
      {error && <p role="alert" className="mt-1.5 flex gap-2 text-sm text-red"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{error}</p>}
    </li>
  );
}

/** Uploads new documents, or a new version of the document it is given. */
export function UploadPanel({ matter, document, open, onOpenChange }: { matter: MatterDetail; document?: MatterDocument; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const save = useSaveDocument(matter.id);
  const [items, setItems] = useState<Item[]>([]);
  const [labels, setLabels] = useState<DocumentLabels>({ category: '', tags: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const stop = useRef<AbortController | null>(null);
  const lastId = useRef(0);
  const shown = useRef(true);
  useEffect(() => { shown.current = true; return () => { shown.current = false; }; }, []);
  const checking = items.some((item) => item.state === 'checking');
  const waiting = items.filter((item) => item.state === 'ready' || item.state === 'failed');

  function add(files: FileList | null) {
    if (!files?.length || busy) return;
    const added = [...(document ? [files[0]!] : files)].map((file): Item => {
      const error = fileProblem(file.name, file.size) ?? undefined;
      return { id: ++lastId.current, file, state: error ? 'refused' : 'ready', sent: 0, error };
    });
    setItems((now) => document ? added : [...now, ...added]);
    setErrors((now) => { const rest = { ...now }; delete rest.file; return rest; });
  }

  function close() {
    stop.current?.abort();
    setItems([]);
    setErrors({});
    setLabels({ category: '', tags: '' });
    onOpenChange(false);
  }

  /** One after another, so a slow line is not shared between files. */
  async function send(chosen: Item[]) {
    const api = createDocumentsApi(orgId, matter.id);
    const control = new AbortController();
    stop.current = control;
    setBusy(true);
    let sent = 0;
    for (const { id, file } of chosen) {
      const change = (part: Partial<Item>) => setItems((now) => now.map((item) => item.id === id ? { ...item, ...part } : item));
      try {
        change({ state: 'sending', sent: 0, error: undefined });
        const link = await api.startUpload(file.name, file.size, control.signal);
        await putFile(link.url, link.headers, file, (share) => change({ sent: share }), control.signal);
        change({ state: 'checking', sent: 1 });
        const uploaded = { uploadId: link.uploadId, fileName: file.name };
        await save(document ? await api.addVersion(document.id, uploaded)
          : await api.create({ ...uploaded, name: nameWithoutEnding(file.name), category: labels.category as DocumentCategory, tags: readTags(labels.tags) }));
        change({ state: 'done' });
        sent += 1;
      } catch (error) {
        if (control.signal.aborted) break;
        // Leaving the page does not stop an upload, so a failure is told wherever the person is now.
        if (!shown.current) notify.failed(error, `${file.name} was not uploaded`);
        change({ state: 'failed', error: error instanceof Error ? error.message : 'The upload failed. Try again.' });
      }
    }
    setBusy(false);
    if (control.signal.aborted) return;
    const left = items.filter((item) => item.state !== 'done').length - sent;
    if (sent > 0 && left === 0) {
      notify.done(document ? 'New version added' : sent === 1 ? 'Document added' : `${sent} documents added`, document?.name ?? (chosen.length === 1 ? chosen[0]!.file.name : undefined));
      close();
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Record<string, string> = { ...(!document && checkLabels(labels)), ...(waiting.length === 0 && { file: 'Choose a file to upload.' }) };
    setErrors(found);
    if (Object.keys(found).length === 0) void send(waiting); else focusFirstInvalid(event.currentTarget);
  }

  const action = document ? 'Add version' : waiting.length > 1 ? `Upload ${waiting.length} files` : 'Upload';
  return (
    <Panel open={open} onOpenChange={(next) => { if (!next && !busy) close(); }} title={document ? 'Add a new version' : 'Upload documents'} description={document ? document.name : `${matter.number}, ${matter.title}`}
      footer={<>{/* A file being checked is about to be saved, so it is too late to stop. */}<Button variant="ghost" disabled={checking} onClick={close}>{busy ? 'Stop' : items.some((item) => item.state === 'done') ? 'Close' : 'Cancel'}</Button><Button type="submit" form="upload-form" loading={busy}>{action}</Button></>}>
      <form id="upload-form" onSubmit={submit} noValidate className="grid gap-5">
        <div>
          <label
            onDragOver={(event) => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(event) => { event.preventDefault(); setOver(false); add(event.dataTransfer.files); }}
            className={cn('grid cursor-pointer justify-items-center gap-1 rounded-lg border border-dashed px-4 py-7 text-center transition-colors duration-120 hover:border-primary hover:bg-tint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
              over ? 'border-primary bg-tint' : errors.file ? 'border-red' : 'border-control', busy && 'pointer-events-none opacity-50')}>
            <input type="file" className="sr-only" multiple={!document} accept={FILE_ACCEPT} disabled={busy} aria-label={document ? 'Choose a file' : 'Choose files'} aria-describedby="upload-rule" aria-invalid={errors.file ? true : undefined}
              onChange={(event) => { add(event.target.files); event.target.value = ''; }} />
            <FileUp className="mb-1 size-6 text-primary" aria-hidden="true" />
            <span className="font-[560]">{document ? 'Choose a file' : 'Choose files'}<span className="font-normal text-muted max-md:hidden">{document ? ' or drop it here' : ' or drop them here'}</span></span>
            <span id="upload-rule" className="text-sm text-muted">{FILE_RULE}</span>
          </label>
          {errors.file && <p role="alert" className="mt-1.5 text-xs text-red">{errors.file}</p>}
        </div>
        {items.length > 0 && (
          <ul aria-label="Chosen files" className="-my-2 divide-y">
            {items.map((item) => <FileRow key={item.id} item={item} busy={busy} onRetry={() => { const found = document ? {} : checkLabels(labels); setErrors(found); if (Object.keys(found).length === 0) void send([item]); }} onRemove={() => setItems((now) => now.filter((other) => other.id !== item.id))} />)}
          </ul>
        )}
        {document ? <p className="text-sm text-muted">Version {document.versions[0].number} and older ones stay as they are.</p>
          : <DocumentFields value={labels} onChange={(change) => setLabels((now) => ({ ...now, ...change }))} errors={errors} disabled={busy} />}
      </form>
    </Panel>
  );
}
