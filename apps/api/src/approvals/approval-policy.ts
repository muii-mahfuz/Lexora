import type { Role } from '@lexora/shared';

import { Actor, checkAccess } from '../access/access-policy';
import { Invitation, isPrivileged } from '../invitations/invitation-policy';

export interface ApprovalRequest {
  organizationId: string;
  invitationId: string;
  requesterId: string;
  requesterIdentityId: string;
  proposedRole: Role;
  emailNormalized: string;
  decidedAt: Date | null;
}

export function isCurrentRequest(
  request: ApprovalRequest,
  invitation: Invitation & { id: string },
): boolean {
  return request.decidedAt === null && invitation.status === 'awaiting_approval' &&
    isPrivileged(request.proposedRole) && request.proposedRole === invitation.proposedRole &&
    !!request.organizationId && request.organizationId === invitation.organizationId &&
    !!request.invitationId && request.invitationId === invitation.id &&
    !!request.emailNormalized && request.emailNormalized === invitation.emailNormalized;
}

export function canDecide(
  actor: Actor,
  request: ApprovalRequest,
  invitation: Invitation & { id: string },
): boolean {
  return isCurrentRequest(request, invitation) &&
    !!request.requesterId.trim() && !!request.requesterIdentityId.trim() &&
    actor.membershipId.trim().toLowerCase() !== request.requesterId.trim().toLowerCase() &&
    actor.identityId.trim().toLowerCase() !== request.requesterIdentityId.trim().toLowerCase() &&
    checkAccess(actor.identityId, actor, request.organizationId, 'role.approve_privileged') === 'allow';
}

// A rejection ends this request. Only an approved, unchanged request
// may proceed to dispatch inside the caller's transaction.
export function invitationDecision(
  actor: Actor,
  request: ApprovalRequest,
  invitation: Invitation & { id: string },
  decision: 'approve' | 'reject',
): 'dispatch' | 'rejected' | null {
  if (!canDecide(actor, request, invitation)) {
    return null;
  }
  if (decision === 'reject') {
    return 'rejected';
  }
  return decision === 'approve' ? 'dispatch' : null;
}

// Only evaluate after operator authentication and a complete eligibility lookup.
export function canUseOperatorFallback(
  operatorIdentityId: string,
  request: ApprovalRequest,
  invitation: Invitation & { id: string },
  eligibleAlternatives: number,
): boolean {
  return isCurrentRequest(request, invitation) &&
    !!operatorIdentityId.trim() && !!request.requesterIdentityId.trim() &&
    operatorIdentityId.trim().toLowerCase() !== request.requesterIdentityId.trim().toLowerCase() &&
    eligibleAlternatives === 0;
}
