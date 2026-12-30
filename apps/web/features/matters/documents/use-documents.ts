'use client';

import { useMutation } from '@tanstack/react-query';

import { createDocumentsApi, type MatterDocument } from '../../../lib/api/documents-api';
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
