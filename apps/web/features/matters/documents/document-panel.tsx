'use client';

import { Download, FileUp, Pencil } from 'lucide-react';
import { useState } from 'react';

import { Facts } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Panel } from '../../../components/ui/overlay';
import type { MatterDocument } from '../../../lib/api/documents-api';
import { formatDateTime, formatSize, sentence } from '../../../lib/format';
import { useDownload } from './use-documents';

export function DocumentPanel({ document, canWork, onClose, onEdit, onAddVersion }: { document: MatterDocument | undefined; canWork: boolean; onClose: () => void; onEdit: () => void; onAddVersion: () => void }) {
  const download = useDownload(document?.matterId ?? '');
  // Keeps the last document on screen while the panel slides away.
  const [last, setLast] = useState(document);
  if (document && document !== last) setLast(document);
  const shown = document ?? last;
  if (!shown) return null;
  return (
    <Panel open={Boolean(document)} onOpenChange={(next) => { if (!next) onClose(); }} title={shown.name} description={`Added by ${shown.creator.name}`}
      footer={canWork ? <><Button variant="ghost" onClick={onEdit}><Pencil /> Edit details</Button><Button onClick={onAddVersion}><FileUp /> Add new version</Button></> : undefined}>
      <div className="grid gap-7">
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
      </div>
    </Panel>
  );
}
