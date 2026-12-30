interface Member {
  id: string;
  role: string;
  state: string;
  email: string;
  identity: { fullName: string } | null;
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
