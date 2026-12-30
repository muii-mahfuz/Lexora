import { normalizeEnglishName } from './name-normalizer';

export type ConflictMatchSource = 'client' | 'party';

/**
 * Safe conflict match projection: names and references only.
 * Never includes Matter content, notes, contact info, or foreign-firm data.
 */
export interface ConflictMatch {
  source: ConflictMatchSource;
  id: string;
  name: string;
  kind?: 'client' | 'opposing' | 'related';
  referenceType: 'client' | 'intake_request' | 'matter';
  referenceId: string;
  referenceNumber?: string;
}

export interface ClientMatchCandidate {
  id: string;
  organizationId: string;
  name: string;
  nameNormalized: string;
}

export interface PartyMatchCandidate {
  id: string;
  organizationId: string;
  name: string;
  nameNormalized: string;
  kind: 'client' | 'opposing' | 'related';
  intakeRequestId: string | null;
  matterId: string | null;
  matter?: { number: string } | null;
}

/**
 * Pure conflict matching helper. Filters strictly by organizationId in
 * addition to database scoping as defense in depth.
 */
export function findSameFirmConflictMatches(
  organizationId: string,
  queryNames: readonly string[],
  clients: readonly ClientMatchCandidate[],
  parties: readonly PartyMatchCandidate[],
  excludeIntakeRequestId?: string,
): ConflictMatch[] {
  const normalizedTargets = new Set(
    queryNames.map(normalizeEnglishName).filter((n) => n.length > 0),
  );

  if (normalizedTargets.size === 0) {
    return [];
  }

  const matches: ConflictMatch[] = [];

  for (const client of clients) {
    if (client.organizationId !== organizationId) {
      continue;
    }
    const clientNorm = client.nameNormalized || normalizeEnglishName(client.name);
    if (normalizedTargets.has(clientNorm)) {
      matches.push({
        source: 'client',
        id: client.id,
        name: client.name,
        referenceType: 'client',
        referenceId: client.id,
      });
    }
  }

  for (const party of parties) {
    if (party.organizationId !== organizationId) {
      continue;
    }
    if (excludeIntakeRequestId && party.intakeRequestId === excludeIntakeRequestId) {
      continue;
    }
    const partyNorm = party.nameNormalized || normalizeEnglishName(party.name);
    if (normalizedTargets.has(partyNorm)) {
      matches.push({
        source: 'party',
        id: party.id,
        name: party.name,
        kind: party.kind,
        referenceType: party.matterId ? 'matter' : 'intake_request',
        referenceId: party.matterId ?? party.intakeRequestId ?? party.id,
        ...(party.matter ? { referenceNumber: party.matter.number } : {}),
      });
    }
  }

  return matches;
}
