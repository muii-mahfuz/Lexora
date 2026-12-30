import type { Role } from '@lexora/shared';

import { hasDefaultPermission, Permission } from './permissions';

export interface Actor {
  identityId: string;
  organizationId: string;
  membershipId: string;
  state: string;
  role: Role;
}

export interface MatterAccess {
  organizationId: string;
  matterId: string;
  membershipId: string;
  assigned: boolean;
  responsible: boolean;
  granted: boolean;
}

/** Is this person signed in, and an Active member of this firm? */
export function checkMembership(
  sessionIdentityId: string | null,
  actor: Actor | null,
  organizationId: string,
): 'allow' | 401 | 403 {
  if (!sessionIdentityId) {
    return 401;
  }
  if (!actor || !organizationId || actor.organizationId !== organizationId ||
      actor.identityId !== sessionIdentityId || actor.state !== 'active' || !actor.membershipId) {
    return 403;
  }
  return 'allow';
}

// The session, membership and access facts must be resolved server-side on every request.
export function checkAccess(
  sessionIdentityId: string | null,
  actor: Actor | null,
  organizationId: string,
  permission: Permission,
  matterId?: string,
  access?: MatterAccess,
): 'allow' | 401 | 403 {
  const membership = checkMembership(sessionIdentityId, actor, organizationId);
  if (membership !== 'allow' || !actor) {
    return membership === 'allow' ? 403 : membership;
  }

  if (matterId === undefined) {
    if (access || ['matter.work', 'matter.assign', 'matter.publish', 'matter.approve_closure',
      'document.share'].includes(permission)) {
      return 403;
    }
    return hasDefaultPermission(actor.role, permission) ? 'allow' : 403;
  }

  if (!matterId || !access || access.organizationId !== organizationId ||
      access.membershipId !== actor.membershipId || access.matterId !== matterId ||
      !hasDefaultPermission(actor.role, permission, access)) {
    return 403;
  }

  if (hasDefaultPermission(actor.role, 'matter.view_all') ||
      access.assigned === true || access.granted === true) {
    return 'allow';
  }
  return 403;
}
