import type { DocumentCategory } from '@prisma/client';

import { Input } from '../common/input';
import { ALLOWED_TYPES, kindOfName, MAX_FILE_SIZE, type FileKind } from './file-types';

export const DOCUMENT_CATEGORIES: readonly DocumentCategory[] = ['pleading', 'evidence', 'agreement', 'correspondence', 'court_order', 'other'];
const MAX_TAGS = 10;

export interface DocumentInput {
  name: string;
  category: DocumentCategory;
  tags: string[];
}

export interface UploadInput {
  /** The upload this person was given a link for. */
  uploadId: string;
  kind: FileKind;
}

export interface AccessInput {
  restricted: boolean;
  /** Who may open it besides the Responsible Lawyer and Managing Partners. */
  allowedIds: string[];
}

function readKind(input: Input): FileKind {
  return kindOfName(input.text('fileName', 1, 255, 'The file needs a name of up to 255 characters.')) ?? input.fail('fileName', `Choose a ${ALLOWED_TYPES} file.`, 'pdf');
}

function readUpload(input: Input): UploadInput {
  return { uploadId: input.id('uploadId', 'Upload the file first.'), kind: readKind(input) };
}

function readDetails(input: Input): DocumentInput {
  const tags = input.texts('tags', MAX_TAGS, 40, `Use up to ${MAX_TAGS} tags of 1 to 40 characters.`);
  return {
    name: input.text('name', 1, 200, 'Name the document, in 1 to 200 characters.'),
    category: input.choice('category', DOCUMENT_CATEGORIES, 'Choose a category.'),
    // "Deed" and "deed" are the same tag.
    tags: tags.filter((tag, index) => tags.findIndex((other) => other.toLowerCase() === tag.toLowerCase()) === index),
  };
}

function read<T>(body: unknown, requestId: string, fields: (input: Input) => T): T {
  const input = new Input(body);
  const value = fields(input);
  input.check(requestId);
  return value;
}

export const readUploadRequest = (body: unknown, requestId: string): { kind: FileKind; size: number } => read(body, requestId, (input) => {
  const size = input.raw('size');
  const allowed = typeof size === 'number' && Number.isInteger(size) && size > 0 && size <= MAX_FILE_SIZE;
  return { kind: readKind(input), size: allowed ? size : input.fail('size', size === 0 ? 'This file is empty.' : 'A file can be up to 25 MB.', 0) };
});

export const readNewDocument = (body: unknown, requestId: string): DocumentInput & UploadInput =>
  read(body, requestId, (input) => ({ ...readDetails(input), ...readUpload(input) }));

export const readNewVersion = (body: unknown, requestId: string): UploadInput => read(body, requestId, readUpload);

export const readDocumentChange = (body: unknown, requestId: string): DocumentInput => read(body, requestId, readDetails);

export const readAccess = (body: unknown, requestId: string): AccessInput => read(body, requestId, (input) => {
  const restricted = input.flag('restricted', 'Choose who can open the document.');
  const nobody = Array.isArray(input.raw('allowedIds')) && (input.raw('allowedIds') as unknown[]).length === 0;
  // A document that everyone on the Matter can open has no list.
  return { restricted, allowedIds: !restricted || nobody ? [] : input.ids('allowedIds', 50, 'Choose up to 50 people from the Matter team.') };
});

export const readArchived = (body: unknown, requestId: string): boolean => read(body, requestId, (input) => input.flag('archived', 'Say whether the document is archived.'));
