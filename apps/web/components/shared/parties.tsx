import { cn } from '../../lib/cn';
import type { PartyKind } from '../../lib/intake-rules';

const sides: Array<{ kind: PartyKind; label: string }> = [
  { kind: 'client', label: 'Client side' },
  { kind: 'opposing', label: 'Other side' },
  { kind: 'related', label: 'Also involved' },
];

/** Who stands where. The two sides face each other, as on a pleading. */
export function Parties({ parties }: { parties: Array<{ id: string; name: string; kind: PartyKind }> }) {
  if (parties.length === 0) return <p className="text-muted">No parties were recorded.</p>;
  return (
    <dl className={cn('grid gap-x-6 gap-y-5', parties.some((party) => party.kind === 'related') ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
      {sides.map(({ kind, label }) => {
        const names = parties.filter((party) => party.kind === kind);
        if (names.length === 0 && kind === 'related') return null;
        return (
          <div key={kind} className="min-w-0 border-t-2 border-line pt-2.5">
            <dt className="text-xs text-muted">{label}</dt>
            {names.length === 0 ? <dd className="mt-1 text-muted">Nobody named</dd> : names.map((party) => <dd key={party.id} className="mt-1 font-[560] break-words">{party.name}</dd>)}
          </div>
        );
      })}
    </dl>
  );
}
