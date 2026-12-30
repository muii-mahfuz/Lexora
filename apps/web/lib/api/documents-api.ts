import { requestJson } from '../api-client';
import type { Person } from './tasks-api';

export type DocumentCategory = 'pleading' | 'evidence' | 'agreement' | 'correspondence' | 'court_order' | 'other';
export const documentCategories: DocumentCategory[] = ['pleading', 'evidence', 'agreement', 'correspondence', 'court_order', 'other'];

export interface DocumentVersion {
  id: string;
  number: number;
  size: number;
  /** The file type, such as pdf. */
  kind: string | null;
  createdAt: string;
  uploadedBy: Person;
}
export interface MatterDocument {
  id: string;
  matterId: string;
  name: string;
  category: DocumentCategory;
  tags: string[];
  /** Open only to the Responsible Lawyer, Managing Partners and the people in `allowed`. */
  restricted: boolean;
  allowed: Person[];
  archivedAt: string | null;
  createdAt: string;
  creator: Person;
  /** Newest first, never empty. */
  versions: [DocumentVersion, ...DocumentVersion[]];
}
export interface DocumentInput {
  name: string;
  category: DocumentCategory;
  tags: string[];
}
/** A file that is in storage and waits to be recorded. */
export interface UploadedFile {
  uploadId: string;
  fileName: string;
}
export interface UploadLink {
  uploadId: string;
  url: string;
  headers: Record<string, string>;
  expiresAt: string;
}

export function createDocumentsApi(orgId: string, matterId: string) {
  const base = `/api/v1/orgs/${encodeURIComponent(orgId)}/matters/${encodeURIComponent(matterId)}/documents`;
  const at = (id: string, rest = '') => `${base}/${encodeURIComponent(id)}${rest}`;
  const send = <T>(method: 'POST' | 'PATCH' | 'PUT', url: string, body: unknown, signal?: AbortSignal) => requestJson<T>(url, { method, body: JSON.stringify(body), signal });
  return {
    list: () => requestJson<MatterDocument[]>(base),
    startUpload: (fileName: string, size: number, signal?: AbortSignal) => send<UploadLink>('POST', `${base}/uploads`, { fileName, size }, signal),
    create: (input: DocumentInput & UploadedFile) => send<MatterDocument>('POST', base, input),
    addVersion: (id: string, file: UploadedFile) => send<MatterDocument>('POST', at(id, '/versions'), file),
    update: (id: string, input: DocumentInput) => send<MatterDocument>('PATCH', at(id), input),
    setAccess: (id: string, restricted: boolean, allowedIds: string[]) => send<MatterDocument>('PUT', at(id, '/access'), { restricted, allowedIds }),
    setArchived: (id: string, archived: boolean) => send<MatterDocument>('POST', at(id, '/archive'), { archived }),
    downloadLink: (id: string, versionId: string) => requestJson<{ url: string }>(at(id, `/versions/${encodeURIComponent(versionId)}/download`)),
  };
}
