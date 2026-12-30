/** The Prisma selection for a colleague's name, and its shape in a response. */
export const personSelect = { select: { id: true, identity: { select: { fullName: true } } } } as const;

/** How a Matter is named beside its work in a list for the whole firm. */
export const matterNameSelect = { select: { id: true, number: true, title: true } } as const;

export interface MatterName {
  id: string;
  number: string;
  title: string;
}

export interface Person {
  id: string;
  name: string;
}

export function toPerson(row: { id: string; identity: { fullName: string } | null }): Person {
  return { id: row.id, name: row.identity?.fullName ?? 'Unknown' };
}
