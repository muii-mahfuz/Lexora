import type { Prisma } from '@prisma/client';

/** Call within the same transaction as the associated business change. */
export async function appendAudit(
  tx: Prisma.TransactionClient,
  event: {
    organizationId: string | null;
    actorId: string | null;
    action: string;
    targetType: string;
    targetId: string;
    requestId?: string;
    conflictResult?: 'clear' | 'potential_conflict';
    checkedByMembershipId?: string;
    at?: Date;
  },
): Promise<void> {
  await tx.auditLog.create({
    data: {
      organizationId: event.organizationId,
      actorId: event.actorId,
      action: event.action,
      targetType: event.targetType,
      targetId: event.targetId,
      metadata: {
        ...(event.requestId ? { requestId: event.requestId } : {}),
        ...(event.conflictResult ? { conflictResult: event.conflictResult } : {}),
        ...(event.checkedByMembershipId ? { checkedByMembershipId: event.checkedByMembershipId } : {}),
      },
      ...(event.at ? { at: event.at } : {}),
    },
  });
}
