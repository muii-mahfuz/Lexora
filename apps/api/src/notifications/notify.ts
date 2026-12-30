import type { NotificationTarget, NotificationType, Prisma } from '@prisma/client';

export interface NotificationInput {
  organizationId: string;
  matterId: string;
  /** Whose action this is. Nobody is told about what they did themselves. */
  by: string;
  to: readonly string[];
  type: NotificationType;
  target: NotificationTarget;
  targetId: string;
}

/**
 * Tells people about a change, in the write's own transaction. It stores IDs only, because access is
 * checked again when the notification is read. While the same news is unread, it moves up instead of repeating.
 */
export async function notify(tx: Prisma.TransactionClient, { organizationId, matterId, by, to, type, target, targetId }: NotificationInput): Promise<void> {
  const news = { organizationId, matterId, type, targetType: target, targetId };
  for (const membershipId of new Set(to)) {
    if (membershipId === by) continue;
    const { count } = await tx.notification.updateMany({ where: { ...news, membershipId, readAt: null }, data: { createdAt: new Date() } });
    if (count === 0) await tx.notification.create({ data: { ...news, membershipId } });
  }
}
