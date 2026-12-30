'use client';

import { useMutation } from '@tanstack/react-query';

import { createDocumentsApi, type MatterDocument } from '../../../lib/api/documents-api';
import type { MatterDetail } from '../../../lib/api/matters-api';
import { useFirm } from '../../../lib/firm-context';
import { saveFile } from '../../../lib/files';
import { notify } from '../../../lib/notify';
import { keys, useSaveInList } from '../../../lib/queries';

export function useSaveDocument(matterId: string) {
  const { orgId } = useFirm();
  return useSaveInList<MatterDocument>(keys.documents(orgId, matterId), (a, b) => b.versions[0].createdAt.localeCompare(a.versions[0].createdAt));
}

/** Asks for a fresh link each time, because a link works for one minute only. */
export function useDownload(matterId: string) {
  const { orgId } = useFirm();
  return useMutation({
    mutationFn: ({ documentId, versionId }: { documentId: string; versionId: string }) => createDocumentsApi(orgId, matterId).downloadLink(documentId, versionId),
    onSuccess: ({ url }) => saveFile(url),
    onError: (error) => notify.failed(error, 'The file could not be downloaded'),
  });
}

/** Who may do more than work on a document. The server decides again. */
export function useDocumentRights(matter: MatterDetail, canWork: boolean) {
  const { firm, can } = useFirm();
  const leads = matter.responsibleLawyerId === firm.membershipId;
  return { canRestrict: canWork && leads, canArchive: canWork && (leads || can('matter.view_all')) };
}

export function useArchive(matterId: string) {
  const { orgId } = useFirm();
  const save = useSaveDocument(matterId);
  return useMutation({
    mutationFn: ({ document, archived }: { document: MatterDocument; archived: boolean }) => createDocumentsApi(orgId, matterId).setArchived(document.id, archived),
    onSuccess: async (saved, { archived }) => {
      await save(saved);
      notify.done(archived ? 'Document archived' : 'Document restored', saved.name);
    },
    onError: (error, { archived }) => notify.failed(error, archived ? 'The document was not archived' : 'The document was not restored'),
  });
}
