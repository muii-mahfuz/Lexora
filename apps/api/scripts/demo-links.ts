import type { NotificationTarget, NotificationType, Prisma } from '@prisma/client';

import { appendAudit, type AuditAction } from '../src/common/audit/audit-writer';
import { mimeOf } from '../src/documents/file-types';
import { demoId } from './demo-data';
import { demoPdf } from './demo-pdf';

// Invented restricted and archived documents, a mention and unread notifications.
// A step of its own again, because databases from the first two phases already hold the rest of the work.

const DAY = 24 * 60 * 60 * 1000;
const organizationId = '11111111-1111-4111-8111-111111111111';
const DEMURRAGE = 2;

/**
 * Adds them once, to the demurrage claim that Sadia leads with Farhan (`lawyer.shared`) on the team.
 * Call inside a transaction, after `loadDemoWork`.
 */
export async function loadDemoLinks(tx: Prisma.TransactionClient, store: (organizationId: string, mime: string, bytes: Buffer) => Promise<string>, now = new Date()): Promise<{ loaded: boolean }> {
  const id = (kind: Parameters<typeof demoId>[1], index: number) => demoId('3', kind, DEMURRAGE * 100 + index);
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('lexora:demo-links'))`;
  if (await tx.document.findUnique({ where: { id: id('document', 51) }, select: { id: true } })) return { loaded: false };

  const matterId = demoId('3', 'matter', DEMURRAGE);
  const at = (days: number) => new Date(now.getTime() + days * DAY);
  const member = async (email: string) => {
    const row = await tx.matterMember.findFirst({ where: { matterId, membership: { organizationId, emailNormalized: email } }, select: { membership: { select: { id: true, identityId: true } } } });
    if (!row?.membership.identityId) throw new Error(`${email} is not on the demurrage Matter, so the last demo records were not added.`);
    return { id: row.membership.id, identityId: row.membership.identityId };
  };
  const sadia = await member('sadia.rahman@lexora.test'); const farhan = await member('lawyer.shared@lexora.test');
  const audit = (action: AuditAction, targetId: string, days: number) =>
    appendAudit(tx, { organizationId, actorId: sadia.identityId, action, targetType: 'document', targetId, requestId: 'demo-links-3', at: at(days) });

  for (const { index, name, lines, added, restricted = false, archived } of [
    { index: 51, name: 'Settlement limits', lines: ['For the client and the Responsible Lawyer only', 'Not less than nine days. Two payments are acceptable.'], added: -8, restricted: true },
    { index: 52, name: 'Chronology, first attempt', lines: ['Replaced by the dates in the statement of claim.'], added: -58, archived: -51 },
  ]) {
    const documentId = id('document', index);
    await tx.document.create({ data: { id: documentId, organizationId, matterId, creatorId: sadia.id, name, category: 'other', tags: [], restricted, createdAt: at(added), archivedAt: archived === undefined ? null : at(archived) } });
    const bytes = demoPdf(name, lines);
    const fileKey = await store(organizationId, mimeOf('pdf'), bytes);
    await tx.documentVersion.create({ data: { organizationId, documentId, number: 1, fileKey, size: bytes.length, mime: mimeOf('pdf'), uploadedById: sadia.id, createdAt: at(added) } });
    await audit('document.uploaded', documentId, added);
    if (restricted) await audit('document.access_changed', documentId, added);
    if (archived !== undefined) await audit('document.archived', documentId, archived);
  }

  const reply = await tx.task.findUniqueOrThrow({ where: { id: id('task', 1) }, select: { id: true } });
  const note = id('note', 51);
  await tx.comment.create({ data: { id: note, organizationId, matterId, taskId: reply.id, authorId: farhan.id, body: '@Sadia Rahman the reply is half written. Can you look at my answer on days four to six?', createdAt: at(-0.2) } });
  await tx.commentMention.create({ data: { organizationId, commentId: note, membershipId: sadia.id, createdAt: at(-0.2) } });

  const tell = (membershipId: string, type: NotificationType, targetType: NotificationTarget, targetId: string, days: number) =>
    tx.notification.create({ data: { organizationId, matterId, membershipId, type, targetType, targetId, createdAt: at(days) } });
  await tell(sadia.id, 'mentioned', 'comment', note, -0.2);
  await tell(farhan.id, 'task_assigned', 'task', reply.id, -6);
  return { loaded: true };
}
