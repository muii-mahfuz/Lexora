import { Actor, checkAccess } from '../access/access-policy';
import { INVITATION_LIFETIME_MS } from './invitation-link';
import { Invitation, isPrivileged } from './invitation-policy';

export function replacementExpiry(
  actor: Actor,
  invitation: Invitation,
  approvalStillValid: boolean,
  now: Date,
): Date | null {
  if (!['sent', 'expired'].includes(invitation.status) ||
      (isPrivileged(invitation.proposedRole) && !approvalStillValid) ||
      checkAccess(actor.identityId, actor, invitation.organizationId, 'invitation.manage') !== 'allow') {
    return null;
  }
  return new Date(now.getTime() + INVITATION_LIFETIME_MS);
}
