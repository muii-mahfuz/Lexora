'use client';

import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';

import { MatterTab } from '../../components/shared/matter-tab';
import type { ConflictMatch } from '../../lib/api/intake-api';
import { useFirm } from '../../lib/firm-context';
import { firmPath } from '../../lib/navigation';

const kinds = { client: 'as the client', opposing: 'as the opposing party', related: 'as a related party' } as const;

/** The request's own client always matches itself. Hiding that leaves only names worth reading. */
export function otherMatches(matches: ConflictMatch[], clientId: string | null): ConflictMatch[] {
  return matches.filter((match) => !(match.source === 'client' && match.id === clientId));
}

export function Matches({ matches }: { matches: ConflictMatch[] }) {
  const { orgId, can } = useFirm();
  if (matches.length === 0) return <p className="rounded-md bg-sunken px-4 py-3.5">No other client or party in this firm has any of these names.</p>;
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 font-[560] text-amber"><TriangleAlert className="size-4" aria-hidden="true" />{matches.length === 1 ? '1 match' : `${matches.length} matches`} in other records</p>
      <ul className="border-t">
        {matches.map((match) => {
          const href = match.referenceType === 'client' ? firmPath(orgId, `/clients?client=${match.referenceId}`)
            : match.referenceType === 'intake_request' ? firmPath(orgId, `/intake/${match.referenceId}`)
              : can('matter.view') ? firmPath(orgId, `/matters/${match.referenceId}`) : null;
          const place = match.referenceType === 'client' ? 'Client record' : match.referenceType === 'intake_request' ? 'Intake request' : match.referenceNumber ? <MatterTab number={match.referenceNumber} /> : 'Matter';
          return (
            <li key={`${match.source}-${match.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b py-3">
              <span><span className="font-[560]">{match.name}</span>{match.kind && <span className="text-muted"> {kinds[match.kind]}</span>}</span>
              {href ? <Link href={href} className="text-sm text-primary hover:underline">{place}</Link> : <span className="text-sm">{place}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
