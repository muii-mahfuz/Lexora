interface MembershipContext {
  identityId: string | null;
  organizationId: string;
  state: string;
}

// Only apply to server-loaded memberships. Each firm request still needs the guard.
export function activeFirmIds(
  identityId: string,
  memberships: readonly MembershipContext[],
): string[] {
  if (!identityId) {
    return [];
  }
  const ids = new Set<string>();
  for (const member of memberships) {
    if (member.identityId === identityId && member.state === 'active' && member.organizationId) {
      ids.add(member.organizationId);
    }
  }
  return [...ids];
}
