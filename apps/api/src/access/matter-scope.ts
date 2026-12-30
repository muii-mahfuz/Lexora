import type { MatterState, Prisma } from '@prisma/client';

import { appendAudit, type AuditAction } from '../common/audit/audit-writer';
import { personSelect, toPerson, type Person } from '../common/person';
import { conflict } from '../common/problem';
import type { Actor } from './access-policy';
import { MATTER_CLOSED, type MatterRequestAccess } from './access-guard';
import { hasDefaultPermission } from './permissions';

/** The Matters this person may see. Start every list, count and search of Matter content from it. */
export function visibleMatters(actor: Actor): Prisma.MatterWhereInput {
  return {
    organizationId: actor.organizationId,
    ...(hasDefaultPermission(actor.role, 'matter.view_all') ? {} : {
      OR: [
        { responsibleLawyerId: actor.membershipId },
        { members: { some: { membershipId: actor.membershipId, removedAt: null } } },
      ],
    }),
  };
}

/**
 * Reads the state inside a write's own transaction and holds it until the write is done,
 * so that the Matter cannot close in between. Others can still write to the Matter meanwhile.
 */
export async function holdMatterState(tx: Prisma.TransactionClient, organizationId: string, matterId: string): Promise<MatterState | null> {
  const rows = await tx.$queryRaw<Array<{ state: MatterState }>>`
    SELECT state::text AS state FROM matter WHERE id = ${matterId}::uuid AND organization_id = ${organizationId}::uuid FOR SHARE`;
  return rows[0]?.state ?? null;
}

/** Starts every write inside a Matter. Refuses it when the Matter closed after the guard looked. */
export async function holdOpenMatter(tx: Prisma.TransactionClient, { actor, matter, requestId }: MatterRequestAccess): Promise<void> {
  if (await holdMatterState(tx, actor.organizationId, matter.matterId) === 'closed') conflict(MATTER_CLOSED.code, MATTER_CLOSED.message, requestId);
}

/** Which of these people are Active members of the Matter's team. */
export async function teamAmong(tx: Prisma.TransactionClient, organizationId: string, matterId: string, membershipIds: string[]): Promise<Set<string>> {
  const rows = await tx.membership.findMany({
    where: {
      id: { in: membershipIds }, organizationId, state: 'active',
      OR: [{ matterMemberships: { some: { matterId, removedAt: null } } }, { mattersResponsible: { some: { id: matterId } } }],
    },
    select: { id: true },
  });
  return new Set(rows.map((row) => row.id));
}

/** The people who can open this Matter: its team and every Managing Partner. */
export async function matterReaders(tx: Prisma.TransactionClient, organizationId: string, matterId: string): Promise<Person[]> {
  const rows = await tx.membership.findMany({
    where: {
      organizationId, state: 'active', identityId: { not: null },
      OR: [{ role: 'managing_partner' }, { matterMemberships: { some: { matterId, removedAt: null } } }, { mattersResponsible: { some: { id: matterId } } }],
    },
    ...personSelect,
  });
  return rows.map(toPerson).sort((a, b) => a.name.localeCompare(b.name, ['en', 'bn']));
}

/** Records who changed what inside a Matter. Call it in the write's own transaction. */
export function auditWork(tx: Prisma.TransactionClient, { actor, requestId }: MatterRequestAccess, action: AuditAction, targetType: string, targetId: string): Promise<void> {
  return appendAudit(tx, { organizationId: actor.organizationId, actorId: actor.identityId, action, targetType, targetId, requestId });
}

/**
 * The documents of this Matter that this person may open. A restricted one is for the Responsible Lawyer,
 * Managing Partners and the people listed on it. Start everything that reads, changes or names a document from here.
 */
export function openDocuments({ actor, matter }: MatterRequestAccess): Prisma.DocumentWhereInput {
  const all = matter.responsible || hasDefaultPermission(actor.role, 'matter.view_all');
  return {
    organizationId: actor.organizationId, matterId: matter.matterId,
    ...(!all && { OR: [{ restricted: false }, { access: { some: { membershipId: actor.membershipId, removedAt: null } } }] }),
  };
}
