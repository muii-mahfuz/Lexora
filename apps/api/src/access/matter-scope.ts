import type { MatterState, Prisma } from '@prisma/client';

import type { Actor } from './access-policy';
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
