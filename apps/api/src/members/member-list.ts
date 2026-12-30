import type { Role } from '@lexora/shared';

import type { Actor } from '../access/access-policy';

type ListedMembership = Omit<Actor, 'identityId'> & { identityId: string | null };

// Apply after the caller has passed the appropriate list permission check.
// Only assignment candidates need to be Active. The management view spans states.
export function listMembers(
  organizationId: string,
  members: readonly ListedMembership[],
  state?: string,
  role?: Role,
): Pick<Actor, 'membershipId' | 'role' | 'state'>[] {
  return members
    .filter((member) => organizationId && member.organizationId === organizationId &&
      member.membershipId && (member.state !== 'active' || member.identityId) &&
      (state === undefined || member.state === state) &&
      (role === undefined || member.role === role))
    .map(({ membershipId, role, state }) => ({ membershipId, role, state }));
}

export function activeLawyerIds(organizationId: string, members: readonly ListedMembership[]): string[] {
  return listMembers(organizationId, members, 'active', 'lawyer')
    .map((member) => member.membershipId);
}
