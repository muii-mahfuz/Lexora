import type { Prisma } from '@prisma/client';

export type AuditAction =
  | 'auth.login_succeeded'
  | 'auth.login_failed'
  | 'auth.logout'
  | 'organization.created'
  | 'invitation.created'
  | 'invitation.approved'
  | 'invitation.rejected'
  | 'invitation.accepted'
  | 'invitation.revoked'
  | 'invitation.resent'
  | 'invitation.expired'
  | 'invitation.owner_changed'
  | 'invitation.role_changed'
  | 'membership.suspended'
  | 'membership.reactivated'
  | 'intake.conflict_result_recorded'
  | 'client.created'
  | 'intake.created'
  | 'intake.conflict_check_started'
  | 'intake.accepted'
  | 'intake.rejected'
  | 'matter.created'
  | 'matter.lawyer_assigned'
  | 'task.created'
  | 'task.updated'
  | 'case.created'
  | 'case.updated'
  | 'event.created'
  | 'event.updated'
  | 'document.uploaded'
  | 'document.version_added'
  | 'document.updated'
  | 'document.access_changed'
  | 'document.archived'
  | 'document.restored';

/** Call within the same transaction as the associated business change. */
export async function appendAudit(
  tx: Prisma.TransactionClient,
  event: {
    organizationId: string | null;
    actorId: string | null;
    action: AuditAction;
    targetType: string;
    targetId: string;
    requestId: string;
    conflictResult?: 'clear' | 'potential_conflict';
    checkedByMembershipId?: string;
    assignedMembershipId?: string;
    matterNumber?: string;
    billingModel?: 'hourly' | 'fixed_fee' | 'retainer_based' | 'expense_based';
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
        requestId: event.requestId,
        ...(event.conflictResult ? { conflictResult: event.conflictResult } : {}),
        ...(event.checkedByMembershipId ? { checkedByMembershipId: event.checkedByMembershipId } : {}),
        ...(event.assignedMembershipId ? { assignedMembershipId: event.assignedMembershipId } : {}),
        ...(event.matterNumber ? { matterNumber: event.matterNumber } : {}),
        ...(event.billingModel ? { billingModel: event.billingModel } : {}),
      },
      ...(event.at ? { at: event.at } : {}),
    },
  });
}
