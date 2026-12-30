'use client';

import { Download, FileImage, FileText, FileUp } from 'lucide-react';

import { DataTable, type Column } from '../../../components/shared/data-table';
import { Empty, ListSheet, LoadError, LoadingRows } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import type { MatterDocument } from '../../../lib/api/documents-api';
import { FILE_RULE } from '../../../lib/files';
import { formatDate, formatSize, sentence } from '../../../lib/format';
import { useDocuments, useMatterWork } from '../../../lib/queries';
import { useUrlState } from '../../../lib/use-url-state';
import { DocumentForm } from './document-form';
import { DocumentPanel } from './document-panel';
import { UploadPanel } from './upload-panel';
import { useDownload } from './use-documents';

function DocumentName({ document }: { document: MatterDocument }) {
  const { kind } = document.versions[0];
  const Icon = kind === 'jpg' || kind === 'png' ? FileImage : FileText;
  return (
    <span className="flex items-start gap-3">
      <Icon className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden="true" />
      <span className="min-w-0"><span className="block font-[600] break-words">{document.name}</span>{document.tags.length > 0 && <span className="block text-sm break-words text-muted">{document.tags.join(', ')}</span>}</span>
    </span>
  );
}

const columns: Column<MatterDocument>[] = [
  { key: 'name', header: 'Document', sort: (row) => row.name, cell: (row) => <DocumentName document={row} /> },
  { key: 'category', header: 'Category', sort: (row) => row.category, cell: (row) => sentence(row.category) },
  { key: 'version', header: 'Version', sort: (row) => row.versions[0].number, cell: (row) => row.versions[0].number, phoneCell: (row) => `Version ${row.versions[0].number}` },
  { key: 'file', wideOnly: true, header: 'File', cell: ({ versions: [latest] }) => <span className="whitespace-nowrap text-muted">{[latest.kind?.toUpperCase(), formatSize(latest.size)].filter(Boolean).join(', ')}</span> },
  { key: 'updated', header: 'Updated', sort: (row) => row.versions[0].createdAt, cell: (row) => <span className="whitespace-nowrap">{formatDate(row.versions[0].createdAt)}</span> },
];

export function MatterDocuments({ matterId }: { matterId: string }) {
  const { matter, canWork } = useMatterWork(matterId);
  const documents = useDocuments(matterId);
  const download = useDownload(matterId);
  const [params, setParams] = useUrlState();
  if (!matter) return null; // MatterFrame shows loading and errors.
  if (documents.isError) return <LoadError error={documents.error} what="documents" onRetry={() => void documents.refetch()} />;
  if (!documents.data) return <LoadingRows label="Loading documents" />;

  const all = documents.data;
  const chosen = all.find((document) => document.id === params.get('document'));
  const step = params.get('do'); // What is being done to the chosen document.
  const upload = canWork && <Button size="sm" onClick={() => setParams({ new: '1' })}><FileUp /> Upload</Button>;
  return (
    <>
      {all.length === 0 ? (
        <Empty title="No documents yet" action={upload}>{canWork ? FILE_RULE : 'Documents added to this Matter will show here.'}</Empty>
      ) : (
        <ListSheet filters={<p className="px-2 text-sm text-muted">{all.length === 1 ? '1 document' : `${all.length} documents`}</p>} search={upload}>
          <DataTable caption="Documents" columns={columns} rows={all} pinHeader={false} initialSort={{ key: 'updated', descending: true }}
            onOpen={(row) => setParams({ document: row.id }, { push: true })}
            actions={(row) => <Button size="icon" variant="ghost" aria-label={`Download ${row.name}`} loading={download.isPending && download.variables.documentId === row.id} onClick={() => download.mutate({ documentId: row.id, versionId: row.versions[0].id })}>{!(download.isPending && download.variables.documentId === row.id) && <Download />}</Button>} />
        </ListSheet>
      )}
      <DocumentPanel document={step ? undefined : chosen} canWork={canWork} onClose={() => setParams({ document: null })} onEdit={() => setParams({ do: 'edit' })} onAddVersion={() => setParams({ do: 'version' })} />
      {canWork && <UploadPanel key={step === 'version' ? `version-${chosen?.id}` : 'upload'} matter={matter} document={step === 'version' ? chosen : undefined} open={params.get('new') === '1' || (step === 'version' && Boolean(chosen))} onOpenChange={(open) => { if (!open) setParams({ new: null, do: null }); }} />}
      {canWork && chosen && <DocumentForm key={step === 'edit' ? `edit-${chosen.id}` : 'edit'} document={chosen} open={step === 'edit'} onOpenChange={(open) => { if (!open) setParams({ do: null }); }} />}
    </>
  );
}
