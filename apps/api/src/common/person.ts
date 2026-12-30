/** The Prisma selection for a colleague's name, and its shape in a response. */
export const personSelect = { select: { id: true, identity: { select: { fullName: true } } } } as const;

export interface Person {
  id: string;
  name: string;
}

export function toPerson(row: { id: string; identity: { fullName: string } | null }): Person {
  return { id: row.id, name: row.identity?.fullName ?? 'Unknown' };
}
