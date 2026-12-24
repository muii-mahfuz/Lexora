import type { Role } from '@lexora/shared';

import { Actor, checkAccess } from '../access/access-policy';
import { normalizeEmail } from './invitation-link';

export function isPrivileged(role: Role): boolean {
  return role === 'organization_admin' || role === 'managing_partner';
}

export interface Invitation {
  organizationId: string;
  emailNormalized: string;
  proposedRole: Role;
  status: string;
  inviterId: string | null;
}

// The 30% demo covers staff invitations. Role assignment authority is separate.
export function planStaffInvitation(
  actor: Actor,
  organizationId: string,
  email: string,
  proposedRole: Role,
  canAssignProposedRole: boolean,
  existing: readonly Invitation[],
): 'deny' | 'awaiting_approval' | 'sent' {
  const normalized = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+$/u.test(normalized) || proposedRole === 'client' ||
      !canAssignProposedRole ||
      checkAccess(actor.identityId, actor, organizationId, 'invite.internal') !== 'allow') {
    return 'deny';
  }
  const duplicate = existing.some((invitation) =>
    invitation.organizationId === organizationId &&
    invitation.emailNormalized === normalized &&
    ['awaiting_approval', 'sent'].includes(invitation.status),
  );
  if (duplicate) {
    return 'deny';
  }
  return isPrivileged(proposedRole) ? 'awaiting_approval' : 'sent';
}
