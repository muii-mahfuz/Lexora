'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Facts, FormError, History, Sheet, Skeleton } from '../../components/shared/page';
import { Parties } from '../../components/shared/parties';
import { Button } from '../../components/ui/button';
import { Field, Select } from '../../components/ui/field';
import { Dialog } from '../../components/ui/overlay';
import { assignLawyer } from '../../lib/api/matters-api';
import { useFirm } from '../../lib/firm-context';
import { formatMoment } from '../../lib/due';
import { formatDate, initials, sentence } from '../../lib/format';
import { matterTeamChoices } from '../../lib/matter-team';
import { firmPath } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { keys, useEvents, useIntake, useMatter, useMembers, useTimeline } from '../../lib/queries';
import { TimelineRow } from './timeline/timeline-row';

function AddToTeam({ matterId, assigned, open, onOpenChange }: { matterId: string; assigned: string[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const members = useMembers();
  const [personId, setPersonId] = useState('');
  const free = matterTeamChoices(members.data).filter((person) => !assigned.includes(person.id));
  const assign = useMutation({
    mutationFn: () => assignLawyer(orgId, matterId, personId),
    onSuccess: async () => {
      const name = free.find((person) => person.id === personId)?.name;
      await cache.invalidateQueries({ queryKey: keys.matters(orgId) });
      notify.done('Added to the team', name && `${name} is now on this Matter.`);
      setPersonId('');
      onOpenChange(false);
    },
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Add to the team" description="A lawyer can open this Matter as soon as you add them. Managing Partners can already open it.">
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (personId) assign.mutate(); }}>
        <FormError error={assign.error ?? members.error} />
        {members.data && free.length === 0 ? <p className="text-muted">Every active lawyer and Managing Partner is already on this Matter.</p> : (
          <Field label="Lawyer or Managing Partner">{(props) => <Select {...props} value={personId} onChange={(event) => setPersonId(event.target.value)}><option value="">Choose a person</option>{free.map((person) => <option key={person.id} value={person.id}>{person.label}</option>)}</Select>}</Field>
        )}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={!personId} loading={assign.isPending}>Add to team</Button></div>
      </form>
    </Dialog>
  );
}

/** The request behind the Matter, for people who may open intake. */
function Origin({ intakeId, number, openedAt }: { intakeId: string; number: string; openedAt: string }) {
  const { orgId } = useFirm();
  const intake = useIntake(intakeId); const members = useMembers();
  if (intake.isError) return <Sheet title="Where it came from"><p className="text-muted">The original request could not be loaded.</p></Sheet>;
  if (!intake.data) return <div role="status"><span className="sr-only">Loading the original request</span><Skeleton className="h-48 w-full rounded-xl" /></div>;
  const { summary, createdAt, checkedAt, checkedById, conflictResult, conflictNotes, decidedAt, decidedById, decisionReason } = intake.data;
  const by = (id: string | null) => { const name = members.data?.find((row) => row.id === id)?.identity?.fullName; return name && `by ${name}`; };
  return (
    <Sheet title="Where it came from" action={<Link className="rounded-sm text-sm text-primary hover:underline" href={firmPath(orgId, `/intake/${intakeId}`)}>Open the request</Link>}>
      <p className="mb-6 max-w-[70ch] whitespace-pre-wrap">{summary}</p>
      <History events={[
        { label: 'Request received', at: createdAt },
        !!checkedAt && { label: conflictResult === 'potential_conflict' ? 'Potential conflict recorded' : 'No conflict found', at: checkedAt, by: by(checkedById), note: conflictNotes },
        { label: `Accepted as ${number}`, at: decidedAt ?? openedAt, by: by(decidedById), note: decisionReason },
      ]} />
    </Sheet>
  );
}

/** The next three dates. One whose time has passed stays first until someone says how it went. */
function NextDates({ matterId }: { matterId: string }) {
  const { orgId } = useFirm();
  const events = useEvents(matterId);
  const next = events.data?.filter((event) => event.status === 'scheduled').slice(0, 3);
  const all = firmPath(orgId, `/matters/${matterId}/court-dates`);
  return (
    <Sheet flush title="Next dates" action={<Link href={all} className="rounded-sm text-sm text-primary hover:underline">All dates</Link>}>
      {!next ? <p className="px-6 pb-6 text-muted max-md:px-4">{events.isError ? 'The dates could not be loaded.' : 'Loading the dates.'}</p>
        : next.length === 0 ? <p className="px-6 pb-6 text-muted max-md:px-4">Nothing is coming up.</p> : (
          <ul>
            {next.map((event) => (
              <li key={event.id} className="border-t">
                <Link href={`${all}?date=${event.id}`} className="block px-6 py-3.5 transition-colors duration-120 hover:bg-sunken focus-visible:-outline-offset-2 max-md:px-4">
                  <span className="block font-[560] break-words">{event.title}</span>
                  <span className="block text-sm text-muted">{sentence(event.kind)}, {formatMoment(event.startsAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </Sheet>
  );
}

function Latest({ matterId }: { matterId: string }) {
  const { orgId } = useFirm();
  const timeline = useTimeline(matterId);
  return (
    <Sheet flush title="Latest" action={<Link href={firmPath(orgId, `/matters/${matterId}/timeline`)} className="rounded-sm text-sm text-primary hover:underline">Whole timeline</Link>}>
      {timeline.data ? <ul>{timeline.data.slice(0, 5).map((entry) => <TimelineRow key={entry.id} matterId={matterId} entry={entry} relative />)}</ul>
        : <p className="px-6 pb-6 text-muted max-md:px-4">{timeline.isError ? 'The timeline could not be loaded.' : 'Loading what happened.'}</p>}
    </Sheet>
  );
}

export function MatterOverview({ matterId }: { matterId: string }) {
  const { orgId, can } = useFirm();
  const matter = useMatter(matterId);
  const [adding, setAdding] = useState(false);
  if (!matter.data) return null; // MatterFrame shows loading and errors.

  const { number, client, state, billingModel, members, parties, createdAt, intakeRequestId, responsibleLawyerId } = matter.data;
  const team = [...members].sort((a, b) => Number(b.membershipId === responsibleLawyerId) - Number(a.membershipId === responsibleLawyerId));
  return (
    <>
      <Sheet>
        <Facts className="grid-cols-2 gap-x-6 md:grid-cols-4" items={[
          { label: 'Client', value: can('client.manage') ? <Link className="rounded-sm text-primary hover:underline" href={firmPath(orgId, `/clients?client=${client.id}`)}>{client.name}</Link> : client.name },
          { label: 'Client type', value: sentence(client.type) },
          { label: 'Billing', value: sentence(billingModel) },
          { label: 'Opened', value: formatDate(createdAt) },
        ]} />
      </Sheet>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-6">
          <Latest matterId={matterId} />
          <Sheet title="Parties"><Parties parties={parties} /></Sheet>
          {can('intake.register') && <Origin intakeId={intakeRequestId} number={number} openedAt={createdAt} />}
        </div>
        <div className="grid gap-6">
          <NextDates matterId={matterId} />
          <Sheet title="Team" action={can('matter.assign') && state !== 'closed' && <Button variant="secondary" size="sm" onClick={() => setAdding(true)}><UserPlus /> Add to team</Button>}>
            <ul className="divide-y">
              {team.map((member) => {
                const name = member.membership.identity?.fullName ?? 'Unknown';
                return (
                  <li key={member.membershipId} className="flex min-h-15 items-center gap-3 py-2">
                    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-tint text-sm font-[600] text-primary">{initials(name)}</span>
                    <span className="min-w-0"><span className="block font-[600]">{name}</span><span className="block text-sm text-muted">{member.membershipId === responsibleLawyerId ? 'Responsible lawyer' : sentence(member.membership.role)}</span></span>
                  </li>
                );
              })}
            </ul>
          </Sheet>
        </div>
      </div>
      {can('matter.assign') && <AddToTeam matterId={matterId} assigned={members.map((member) => member.membershipId)} open={adding} onOpenChange={setAdding} />}
    </>
  );
}
