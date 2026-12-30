'use client';

import { Archive, ArchiveRestore, Download, FileUp, Lock, Pencil, Users } from 'lucide-react';
import { useState } from 'react';

import { Facts } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog, Panel } from '../../../components/ui/overlay';
import type { MatterDocument } from '../../../lib/api/documents-api';
import type { MatterDetail } from '../../../lib/api/matters-api';
import { formatDate, formatDateTime, formatSize, sentence } from '../../../lib/format';
import { useArchive, useDocumentRights, useDownload } from './use-documents';

function Access({ document, matter, onChange }: { document: MatterDocument; matter: MatterDetail; onChange?: () => void }) {
  const lead = matter.responsibleLawyer.identity?.fullName ?? 'the responsible lawyer';
  const Icon = document.restricted ? Lock : Users;
  return (
    <section aria-labelledby="access-title">
      <div className="flex min-h-9 items-center justify-between gap-4">
        <h3 id="access-title" className="type-title">Who can open it</h3>
        {onChange && <Button size="sm" variant="secondary" aria-label="Change who can open it" onClick={onChange}>Change</Button>}
      </div>
      <p className="mt-1 flex items-center gap-2 font-[560]"><Icon className="size-4 shrink-0 text-muted" aria-hidden="true" />{document.restricted ? 'Restricted' : 'Everyone on the Matter'}</p>
      {document.restricted && <p className="mt-0.5 text-sm text-muted">{[...document.allowed.map((person) => person.name).filter((name) => name !== lead), lead].join(', ')} and all Managing Partners.</p>}
    </section>
  );
}

export function DocumentPanel({ matter, document, canWork, onClose, onStep }: { matter: MatterDetail; document: MatterDocument | undefined; canWork: boolean; onClose: () => void; onStep: (step: 'edit' | 'version' | 'access') => void }) {
  const download = useDownload(matter.id);
  const archive = useArchive(matter.id);
  const rights = useDocumentRights(matter, canWork);
  const [asking, setAsking] = useState(false);
  // Keeps the last document on screen while the panel slides away.
  const [last, setLast] = useState(document);
  if (document && document !== last) setLast(document);
  const shown = document ?? last;
  if (!shown) return null;
  const archived = Boolean(shown.archivedAt);
  return (
    <Panel open={Boolean(document)} onOpenChange={(next) => { if (!next) onClose(); }} title={shown.name} description={`Added by ${shown.creator.name}`}
      footer={!canWork || (archived && !rights.canArchive) ? undefined
        : archived ? <><span /><Button variant="secondary" loading={archive.isPending} onClick={() => archive.mutate({ document: shown, archived: false })}><ArchiveRestore /> Restore document</Button></>
          : <><Button variant="ghost" onClick={() => onStep('edit')}><Pencil /> Edit details</Button><Button onClick={() => onStep('version')}><FileUp /> Add new version</Button></>}>
      <div className="grid gap-7">
        {shown.archivedAt && <p className="flex items-start gap-2.5 rounded-md bg-ink/6 px-4 py-3 text-sm"><Archive className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />Archived on {formatDate(shown.archivedAt)}. It can be read, but not changed.</p>}
        <Facts className="grid-cols-2 gap-x-6" items={[
          { label: 'Category', value: sentence(shown.category) },
          { label: 'Tags', value: shown.tags.length ? shown.tags.join(', ') : 'None' },
        ]} />
        <section aria-labelledby="versions-title">
          <h3 id="versions-title" className="type-title">Versions</h3>
          <ul className="mt-1 divide-y">
            {shown.versions.map((version, index) => (
              <li key={version.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-[560]">Version {version.number}{index === 0 && shown.versions.length > 1 && <span className="font-normal text-muted">, the newest</span>}</p>
                  <p className="text-sm text-muted">{version.uploadedBy.name}, {formatDateTime(version.createdAt)}</p>
                  <p className="text-sm text-muted">{[version.kind?.toUpperCase(), formatSize(version.size)].filter(Boolean).join(', ')}</p>
                </div>
                <Button size="sm" variant="secondary" aria-label={`Download version ${version.number}`} loading={download.isPending && download.variables.versionId === version.id} onClick={() => download.mutate({ documentId: shown.id, versionId: version.id })}><Download /> Download</Button>
              </li>
            ))}
          </ul>
        </section>
        <Access document={shown} matter={matter} onChange={rights.canRestrict && !archived ? () => onStep('access') : undefined} />
        {rights.canArchive && !archived && (
          <div className="border-t pt-5">
            <Button size="sm" variant="ghost" className="-ml-3" onClick={() => setAsking(true)}><Archive /> Archive document</Button>
          </div>
        )}
      </div>
      <ConfirmDialog open={asking} onOpenChange={setAsking} busy={archive.isPending} title={`Archive “${shown.name}”?`} confirmLabel="Archive document"
        description="It moves to the Archived list. Every version is kept, and you can restore it."
        onConfirm={() => archive.mutate({ document: shown, archived: true }, { onSuccess: () => { setAsking(false); onClose(); } })} />
    </Panel>
  );
}
