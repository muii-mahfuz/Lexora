'use client';

import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';

import { MatterTab } from '../../components/shared/matter-tab';
import type { ConflictMatch, PartySummary } from '../../lib/api/intake-api';
import { useFirm } from '../../lib/firm-context';
import { firmPath } from '../../lib/navigation';
import { useIntakes, useMatters } from '../../lib/queries';

const kinds = { client: 'Client', opposing: 'Opposing party', related: 'Related party' } as const;
const here = { client: 'the client in this request', opposing: 'the other side in this request', related: 'also involved in this request' } as const;

/** The request's own client always matches itself. Hiding that leaves only names worth reading. */
export function otherMatches(matches: ConflictMatch[], clientId: string | null): ConflictMatch[] {
  return matches.filter((match) => !(match.source === 'client' && match.id === clientId));
}

// Only for grouping what the server already matched: "Rahman & Co" and "Rahman & Co." read as one name.
const sameName = (name: string) => name.normalize('NFC').toLowerCase().replace(/[\s.,]+/gu, ' ').trim();

export function Matches({ matches, parties }: { matches: ConflictMatch[]; parties: PartySummary[] }) {
  const { orgId, can } = useFirm();
  const intakes = useIntakes(); const matters = useMatters();
  if (matches.length === 0) return <p className="rounded-md bg-sunken px-4 py-3.5">No other client or party in this firm has any of these names.</p>;

  const groups = new Map<string, ConflictMatch[]>();
  for (const match of matches) groups.set(sameName(match.name), [...(groups.get(sameName(match.name)) ?? []), match]);
  return (
    <div>
      <p className="mb-3 flex items-center gap-2 font-[560] text-amber"><TriangleAlert className="size-4 shrink-0" aria-hidden="true" />{matches.length === 1 ? '1 match' : `${matches.length} matches`} in other records</p>
      <ul className="grid gap-3">
        {[...groups].map(([key, group]) => {
          const party = parties.find((item) => sameName(item.name) === key);
          return (
            <li key={key} className="rounded-lg border">
              <p className="px-4 py-3"><span className="font-[600]">{group[0]?.name}</span>{party && <span className="text-sm text-muted">, {here[party.kind]}</span>}</p>
              <ul>
                {group.map((match) => {
                  const href = match.referenceType === 'client' ? firmPath(orgId, `/clients?client=${match.referenceId}`)
                    : match.referenceType === 'intake_request' ? firmPath(orgId, `/intake/${match.referenceId}`)
                      : can('matter.view') ? firmPath(orgId, `/matters/${match.referenceId}`) : null;
                  const request = match.referenceType === 'intake_request' ? intakes.data?.find((row) => row.id === match.referenceId) : undefined;
                  const matter = match.referenceType === 'matter' ? matters.data?.find((row) => row.id === match.referenceId) : undefined;
                  const place = match.referenceType === 'client' ? 'Client record'
                    : match.referenceType === 'intake_request' ? (request ? `Request from ${request.applicantName}` : 'Intake request')
                      : match.referenceNumber ? <MatterTab number={match.referenceNumber} /> : 'Matter';
                  return (
                    <li key={`${match.source}-${match.id}`} className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-0.5 border-t px-4 py-2 text-sm">
                      <span className="w-32 shrink-0 text-muted">{match.referenceType === 'client' ? 'On file as a client' : match.kind ? kinds[match.kind] : ''}</span>
                      <span className={matter ? 'min-w-0 flex-1 truncate max-md:order-last max-md:basis-full max-md:whitespace-normal' : 'flex-1 max-md:hidden'}>{matter?.title}</span>
                      {href ? <Link href={href} className="ml-auto rounded-sm text-primary hover:underline">{place}</Link> : <span>{place}</span>}
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
