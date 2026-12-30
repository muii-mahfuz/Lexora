interface Member {
  id: string;
  role: string;
  state: string;
  email: string;
  identity: { fullName: string } | null;
}

interface TeamMember {
  membershipId: string;
  membership: { state: string; identity: { fullName: string } | null };
}

/** The people on a Matter who can be given work now. */
export function activeTeam(members: readonly TeamMember[] = []): Array<{ id: string; name: string }> {
  return members
    .filter((member) => member.membership.state === 'active')
    .map((member) => ({ id: member.membershipId, name: member.membership.identity?.fullName ?? 'Unknown' }));
}

/** Who may lead or join a Matter: active Lawyers, then active Managing Partners. */
export function matterTeamChoices(members: readonly Member[] = []): Array<{ id: string; name: string; label: string }> {
  const people = (role: string) => members
    .filter((member) => member.role === role && member.state === 'active')
    .map((member) => ({ id: member.id, name: member.identity?.fullName ?? member.email }));
  return [
    ...people('lawyer').map((person) => ({ ...person, label: person.name })),
    ...people('managing_partner').map((person) => ({ ...person, label: `${person.name} (Managing Partner)` })),
  ];
}
