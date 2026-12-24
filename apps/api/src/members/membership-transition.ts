import { Actor, checkAccess } from '../access/access-policy';

// Evaluate against the target and Admin count locked in the same firm transaction.
export function nextMembershipState(
  actor: Actor,
  target: Actor,
  action: 'suspend' | 'reactivate',
  activeAdminCount: number,
): 'suspended' | 'active' | null {
  if (!target.membershipId || !target.identityId ||
      checkAccess(actor.identityId, actor, target.organizationId, 'member.offboard') !== 'allow') {
    return null;
  }
  if (action === 'reactivate') {
    return target.state === 'suspended' ? 'active' : null;
  }
  if (action !== 'suspend' || target.state !== 'active') {
    return null;
  }
  if (target.role === 'organization_admin' &&
      (!Number.isSafeInteger(activeAdminCount) || activeAdminCount <= 1)) {
    return null;
  }
  return 'suspended';
}
