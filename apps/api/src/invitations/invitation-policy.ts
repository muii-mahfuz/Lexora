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

export function visibleInvitations(actor: Actor, rows: readonly Invitation[]): Invitation[] {
  if (checkAccess(actor.identityId, actor, actor.organizationId, 'invitation.manage') !== 'allow') {
    return [];
  }
  return rows.filter((row) => row.organizationId === actor.organizationId)
    .map(({ organizationId, emailNormalized, proposedRole, status, inviterId }) =>
      ({ organizationId, emailNormalized, proposedRole, status, inviterId }));
}

export function canTransferInvitation(actor: Actor, row: Invitation, owner: Actor): boolean {
  return ['sent', 'awaiting_approval'].includes(row.status) &&
    [actor, owner].every((member) =>
      checkAccess(member.identityId, member, row.organizationId, 'invitation.manage') === 'allow',
    );
}

export function pendingRoleChange(
  actor: Actor, row: Invitation, nextRole: Role, pendingMembership: boolean,
): 'deny' | 'acknowledge' | 'reapprove' | 'reapprove_and_acknowledge' | 'replace' {
  if (nextRole === 'client' || row.proposedRole === 'client' || nextRole === row.proposedRole ||
      checkAccess(actor.identityId, actor, row.organizationId, 'role.assign') !== 'allow') {
    return 'deny';
  }
  if (row.status === 'accepted' && pendingMembership) {
    return isPrivileged(nextRole) ? 'reapprove_and_acknowledge' : 'acknowledge';
  }
  if (!['sent', 'awaiting_approval'].includes(row.status)) {
    return 'deny';
  }
  return isPrivileged(nextRole) ? 'reapprove' : 'replace';
}

export function canRevoke(actor: Actor, row: Invitation): boolean {
  if (!['awaiting_approval', 'sent'].includes(row.status) ||
      actor.state !== 'active' || !actor.identityId || !actor.membershipId ||
      !row.organizationId || actor.organizationId !== row.organizationId) {
    return false;
  }
  return actor.membershipId === row.inviterId ||
    checkAccess(actor.identityId, actor, row.organizationId, 'invitation.manage') === 'allow';
}
