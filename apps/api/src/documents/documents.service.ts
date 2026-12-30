import { ForbiddenException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import type { DocumentCategory, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import type { MatterRequestAccess } from '../access/access-guard';
import { auditWork, holdOpenMatter, openDocuments, teamAmong } from '../access/matter-scope';
import { hasDefaultPermission } from '../access/permissions';
import { apiError } from '../common/api-error';
import { personSelect, toPerson, type Person } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';
import { conflict, invalid, missing, recordId } from '../common/problem';
import { StorageService, type SignedUpload } from '../storage/storage.service';
import type { AccessInput, DocumentInput, UploadInput } from './documents.dto';
import { ALLOWED_TYPES, isKind, kindOfMime, MAX_FILE_SIZE, mimeOf, type FileKind } from './file-types';

const documentSelect = {
  id: true, matterId: true, name: true, category: true, tags: true, restricted: true, archivedAt: true, createdAt: true,
  creator: personSelect,
  access: { where: { removedAt: null }, select: { membership: personSelect }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  versions: { select: { id: true, number: true, size: true, mime: true, createdAt: true, uploadedBy: personSelect }, orderBy: { number: 'desc' } },
} satisfies Prisma.DocumentSelect;

export interface VersionView {
  id: string;
  number: number;
  size: number;
  kind: FileKind | null;
  createdAt: Date;
  uploadedBy: Person;
}

export interface DocumentView {
  id: string;
  matterId: string;
  name: string;
  category: DocumentCategory;
  tags: string[];
  /** Open only to the Responsible Lawyer, Managing Partners and the people in `allowed`. */
  restricted: boolean;
  allowed: Person[];
  archivedAt: Date | null;
  createdAt: Date;
  creator: Person;
  /** Newest first. */
  versions: VersionView[];
}

interface CheckedFile { fileKey: string; size: number; mime: string }

function toView({ creator, access, versions, ...document }: Prisma.DocumentGetPayload<{ select: typeof documentSelect }>): DocumentView {
  return {
    ...document,
    creator: toPerson(creator),
    allowed: access.map((row) => toPerson(row.membership)),
    versions: versions.map(({ mime, uploadedBy, ...version }) => ({ ...version, kind: kindOfMime(mime), uploadedBy: toPerson(uploadedBy) })),
  };
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  /** Archived documents too, so that they can still be read and brought back. */
  async list(access: MatterRequestAccess): Promise<DocumentView[]> {
    const rows = await this.prisma.document.findMany({ where: openDocuments(access), select: documentSelect });
    const latest = (document: DocumentView) => document.versions[0]?.createdAt.getTime() ?? 0;
    return rows.map(toView).sort((a, b) => latest(b) - latest(a));
  }

  /** The browser sends the file straight to storage, to a place only this person and Matter can name. */
  async startUpload(access: MatterRequestAccess, { kind, size }: { kind: FileKind; size: number }): Promise<SignedUpload & { uploadId: string }> {
    const uploadId = randomUUID();
    return { uploadId, ...await this.stored(access, () => this.storage.signUpload(this.uploadKey(access, uploadId), mimeOf(kind), size)) };
  }

  async create(access: MatterRequestAccess, { uploadId, kind, ...details }: DocumentInput & UploadInput): Promise<DocumentView> {
    const { actor: { organizationId, membershipId }, matter: { matterId } } = access;
    return this.record(access, { uploadId, kind }, async (tx, file) => {
      const { id } = await tx.document.create({ data: { ...details, organizationId, matterId, creatorId: membershipId }, select: { id: true } });
      await tx.documentVersion.create({ data: { ...file, organizationId, documentId: id, uploadedById: membershipId, number: 1 } });
      await auditWork(tx, access, 'document.uploaded', 'document', id);
      return id;
    });
  }

  async addVersion(access: MatterRequestAccess, documentId: string, upload: UploadInput): Promise<DocumentView> {
    const { organizationId, membershipId } = access.actor;
    const { id } = await this.requireDocument(this.prisma, access, documentId);
    return this.record(access, upload, async (tx, file) => {
      await this.holdCurrent(tx, access, id);
      const last = await tx.documentVersion.aggregate({ where: { organizationId, documentId: id }, _max: { number: true } });
      await tx.documentVersion.create({ data: { ...file, organizationId, documentId: id, uploadedById: membershipId, number: (last._max.number ?? 0) + 1 } });
      await auditWork(tx, access, 'document.version_added', 'document', id);
      return id;
    });
  }

  async update(access: MatterRequestAccess, documentId: string, details: DocumentInput): Promise<DocumentView> {
    const id = recordId(documentId, 'Document', access.requestId);
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      await this.holdCurrent(tx, access, id);
      await tx.document.update({ where: { id }, data: details });
      await auditWork(tx, access, 'document.updated', 'document', id);
      return this.read(tx, access, id);
    });
  }

  /** Decides who may open a document. That is up to the Responsible Lawyer alone (A29). */
  async setAccess(access: MatterRequestAccess, documentId: string, { restricted, allowedIds }: AccessInput): Promise<DocumentView> {
    const { actor: { organizationId }, matter: { matterId, responsible }, requestId } = access;
    const id = recordId(documentId, 'Document', requestId);
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      await this.holdCurrent(tx, access, id);
      if (!responsible) this.refuse('Only the Responsible Lawyer decides who can open a document.', requestId);
      const rows = await tx.documentAccess.findMany({ where: { organizationId, documentId: id }, select: { membershipId: true, removedAt: true } });
      const current = new Set(rows.filter((row) => !row.removedAt).map((row) => row.membershipId));
      const added = allowedIds.filter((person) => !current.has(person));
      const team = await teamAmong(tx, organizationId, matterId, added);
      // A person who left the team may stay listed. The Matter itself keeps them out.
      if (added.some((person) => !team.has(person))) invalid({ allowedIds: 'Choose active members of the Matter team.' }, requestId);
      await tx.document.update({ where: { id }, data: { restricted } });
      await tx.documentAccess.updateMany({ where: { organizationId, documentId: id, removedAt: null, membershipId: { notIn: allowedIds } }, data: { removedAt: new Date() } });
      await tx.documentAccess.updateMany({ where: { organizationId, documentId: id, membershipId: { in: added } }, data: { removedAt: null } });
      const known = new Set(rows.map((row) => row.membershipId));
      await tx.documentAccess.createMany({ data: added.filter((person) => !known.has(person)).map((membershipId) => ({ organizationId, documentId: id, membershipId })) });
      await auditWork(tx, access, 'document.access_changed', 'document', id);
      return this.read(tx, access, id);
    });
  }

  /** Puts a document away, or brings it back. Nothing is ever deleted. */
  async setArchived(access: MatterRequestAccess, documentId: string, archived: boolean): Promise<DocumentView> {
    const { actor, matter, requestId } = access;
    const id = recordId(documentId, 'Document', requestId);
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      const { archivedAt } = await this.holdDocument(tx, access, id);
      if (!matter.responsible && !hasDefaultPermission(actor.role, 'matter.view_all')) this.refuse('Only the Responsible Lawyer or a Managing Partner can archive a document.', requestId);
      if (Boolean(archivedAt) !== archived) {
        await tx.document.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
        await auditWork(tx, access, archived ? 'document.archived' : 'document.restored', 'document', id);
      }
      return this.read(tx, access, id);
    });
  }

  /** A link that works for one minute. Any version can be opened, also in a Closed Matter. */
  async download(access: MatterRequestAccess, documentId: string, versionId: string): Promise<{ url: string }> {
    const { requestId, actor: { organizationId } } = access;
    const { id } = await this.requireDocument(this.prisma, access, documentId);
    const version = await this.prisma.documentVersion.findFirst({
      where: { id: recordId(versionId, 'Version', requestId), documentId: id, organizationId },
      select: { fileKey: true, mime: true, number: true, document: { select: { name: true, _count: { select: { versions: true } } } } },
    });
    if (!version) return missing('Version', requestId);
    const { name, _count } = version.document;
    const fileName = `${name}${_count.versions > 1 ? ` (version ${version.number})` : ''}.${kindOfMime(version.mime) ?? 'bin'}`;
    // The browser cannot tell why a link failed, so find out here.
    if (await this.stored(access, () => this.storage.sizeOf(version.fileKey)) === null) return conflict('FILE_MISSING', 'This file is not in storage any more. Tell the person who runs Lexora.', requestId);
    return { url: await this.stored(access, () => this.storage.signDownload(version.fileKey, fileName)) };
  }

  /** The person and the Matter are in the place itself, so nobody can finish another person's upload. */
  private uploadKey({ actor, matter }: MatterRequestAccess, uploadId: string): string {
    return `uploads/${actor.organizationId}/${matter.matterId}/${actor.membershipId}/${uploadId}`;
  }

  /** Checks the uploaded file, then saves the records that point at it. A file that is not recorded is removed. */
  private async record(access: MatterRequestAccess, { uploadId, kind }: UploadInput, save: (tx: Prisma.TransactionClient, file: CheckedFile) => Promise<string>): Promise<DocumentView> {
    const uploaded = this.uploadKey(access, uploadId);
    const fileKey = this.storage.newKey(access.actor.organizationId);
    try {
      const size = await this.stored(access, async () => {
        if (await this.storage.sizeOf(uploaded) === null) return null;
        // The upload link still works for a while. Copy first and check the copy, so the checked file is the recorded one.
        await this.storage.copy(uploaded, fileKey);
        return this.storage.sizeOf(fileKey);
      });
      if (size === null) return conflict('UPLOAD_MISSING', 'The file did not arrive. Upload it again.', access.requestId);
      if (size === 0 || size > MAX_FILE_SIZE) return invalid({ fileName: size === 0 ? 'This file is empty.' : 'A file can be up to 25 MB.' }, access.requestId);
      const sound = await this.stored(access, () => isKind(kind, { size, read: (start, end) => this.storage.read(fileKey, start, end) }));
      if (!sound) return invalid({ fileName: `This is not a real ${kind.toUpperCase()} file. Choose a ${ALLOWED_TYPES} file.` }, access.requestId);
      return await this.prisma.$transaction(async (tx) => {
        await holdOpenMatter(tx, access);
        return this.read(tx, access, await save(tx, { fileKey, size, mime: mimeOf(kind) }));
      });
    } catch (error) {
      // The answer to a commit can be lost on its way back. Keep the file unless it is certain that nothing points at it.
      const recorded = await this.prisma.documentVersion.count({ where: { fileKey } }).catch(() => 1);
      if (recorded === 0) await this.tidy(fileKey);
      throw error;
    } finally {
      await this.tidy(uploaded);
    }
  }

  /** Leaves nothing behind. A file that stays by accident is private and unused, so this never fails the request. */
  private async tidy(key: string): Promise<void> {
    await this.storage.discard(key).catch((error: unknown) => this.logger.warn(`A leftover file could not be removed: ${String(error)}`));
  }

  /** Storage is a separate service. Say so when it is the part that failed. */
  private async stored<T>({ requestId }: MatterRequestAccess, work: () => Promise<T>): Promise<T> {
    try { return await work(); }
    catch (error) {
      this.logger.error(`File storage failed (request ${requestId}): ${error instanceof Error ? error.message : String(error)}`);
      throw new ServiceUnavailableException(apiError('STORAGE_UNAVAILABLE', 'File storage is not answering, so nothing was saved. Try again in a moment.', requestId));
    }
  }

  private refuse(message: string, requestId: string): never {
    throw new ForbiddenException(apiError('FORBIDDEN', message, requestId));
  }

  private async requireDocument(tx: Prisma.TransactionClient, access: MatterRequestAccess, documentId: string): Promise<{ id: string; archivedAt: Date | null }> {
    const id = recordId(documentId, 'Document', access.requestId);
    return await tx.document.findFirst({ where: { id, ...openDocuments(access) }, select: { id: true, archivedAt: true } }) ?? missing('Document', access.requestId);
  }

  /** Two versions added at once wait for each other here, so each gets its own number. */
  private async holdDocument(tx: Prisma.TransactionClient, access: MatterRequestAccess, id: string): Promise<{ archivedAt: Date | null }> {
    await tx.$queryRaw`SELECT id FROM document WHERE id = ${id}::uuid AND organization_id = ${access.actor.organizationId}::uuid FOR UPDATE`;
    return this.requireDocument(tx, access, id);
  }

  /** As `holdDocument`, for a change that an archived document does not take. */
  private async holdCurrent(tx: Prisma.TransactionClient, access: MatterRequestAccess, id: string): Promise<void> {
    const { archivedAt } = await this.holdDocument(tx, access, id);
    if (archivedAt) conflict('DOCUMENT_ARCHIVED', 'This document is archived. Restore it first.', access.requestId);
  }

  private async read(tx: Prisma.TransactionClient, { actor: { organizationId }, matter: { matterId } }: MatterRequestAccess, id: string): Promise<DocumentView> {
    return toView(await tx.document.findFirstOrThrow({ where: { id, matterId, organizationId }, select: documentSelect }));
  }
}
