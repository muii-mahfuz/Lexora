import type { Role } from '@lexora/shared';

import { Invitation, isPrivileged } from './invitation-policy';
import { matchesInvitation, normalizeEmail } from './invitation-link';

// Use only after validating the link and email proof. A missing lookup result
// is different from a failed lookup, which must abort acceptance.
export function identityForAcceptance(
  verifiedEmail: string,
  existingIdentity: { id: string; email: string } | null,
  signedInIdentityId: string | null,
): 'register' | 'reuse' | null {
  const email = normalizeEmail(verifiedEmail);
  if (!email) {
    return null;
  }
  if (!existingIdentity) {
    return signedInIdentityId === null ? 'register' : null;
  }
  if (!existingIdentity.id || normalizeEmail(existingIdentity.email) !== email ||
      (signedInIdentityId !== null && signedInIdentityId !== existingIdentity.id)) {
    return null;
  }
  return 'reuse';
}

interface AcceptanceFacts {
  verifiedEmail: string | null;
  fullName: string;
  phone: string;
  roleAcknowledged: boolean;
  approvalCurrent: boolean;
}

// Verification, current approval and the invitation must come from trusted state.
export function activationRole(
  invitation: Invitation & {
    tokenHash: string | null;
    expiresAt: Date | null;
    roleAckRequired: boolean;
  },
  token: string,
  facts: AcceptanceFacts,
  now: Date,
): Role | null {
  if (!facts.verifiedEmail || !facts.fullName.trim() || !facts.phone.trim() ||
      (invitation.roleAckRequired && !facts.roleAcknowledged) ||
      (isPrivileged(invitation.proposedRole) && !facts.approvalCurrent) ||
      !matchesInvitation(invitation, token, facts.verifiedEmail, now)) {
    return null;
  }
  return invitation.proposedRole;
}
