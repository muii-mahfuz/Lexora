'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { Facts, FormError, History, LoadError, PageHeader, Sheet, Skeleton } from '../../components/shared/page';
import { Parties } from '../../components/shared/parties';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { Field, Select } from '../../components/ui/field';
import { Dialog } from '../../components/ui/overlay';
import { assignLawyer } from '../../lib/api/matters-api';
import { useFirm } from '../../lib/firm-context';
import { formatDate, initials, sentence } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { keys, useIntake, useMatter, useMembers } from '../../lib/queries';

function AssignLawyer({ matterId, assigned, open, onOpenChange }: { matterId: string; assigned: string[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { orgId } = useFirm();
  const cache = useQueryClient();
  const members = useMembers();
  const [lawyerId, setLawyerId] = useState('');
  const free = members.data?.filter((row) => row.role === 'lawyer' && row.state === 'active' && !assigned.includes(row.id)) ?? [];
  const assign = useMutation({
    mutationFn: () => assignLawyer(orgId, matterId, lawyerId),
    onSuccess: async () => {
      const name = free.find((row) => row.id === lawyerId)?.identity?.fullName;
      await cache.invalidateQueries({ queryKey: keys.matters(orgId) });
      notify.done('Lawyer added', name && `${name} can now open this Matter.`);
      setLawyerId('');
      onOpenChange(false);
    },
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Add a lawyer" description="They get access to this Matter as soon as you add them.">
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); if (lawyerId) assign.mutate(); }}>
        <FormError error={assign.error ?? members.error} />
        {members.data && free.length === 0 ? <p className="text-muted">Every active lawyer in the firm is already on this Matter.</p> : (
          <Field label="Lawyer">{(props) => <Select {...props} value={lawyerId} onChange={(event) => setLawyerId(event.target.value)}><option value="">Choose a lawyer</option>{free.map((row) => <option key={row.id} value={row.id}>{row.identity?.fullName ?? row.email}</option>)}</Select>}</Field>
        )}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={!lawyerId} loading={assign.isPending}>Add lawyer</Button></div>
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

export function MatterFile({ matterId }: { matterId: string }) {
  const { orgId, can } = useFirm();
  const matter = useMatter(matterId);
  const [adding, setAdding] = useState(false);
  const back = { label: 'Matters', href: firmPath(orgId, '/matters') };
  if (matter.isError) return <><PageHeader back={back} title="Matter" /><LoadError error={matter.error} what="Matter" onRetry={() => void matter.refetch()} /></>;
  if (!matter.data) return <div role="status"><span className="sr-only">Loading the Matter</span><Skeleton className="h-8 w-72" /><Skeleton className="mt-8 h-72 w-full" /></div>;

  const { number, title, client, state, billingModel, members, parties, createdAt, intakeRequestId, responsibleLawyerId } = matter.data;
  const team = [...members].sort((a, b) => Number(b.membershipId === responsibleLawyerId) - Number(a.membershipId === responsibleLawyerId));
  return (
    <>
      <PageHeader back={back} title={title} detail={`For ${client.name}`} />
      <div className="flex items-end justify-between gap-4 pr-1 pl-4">
        <span className="type-ref -mb-px rounded-t-lg border border-b-0 bg-sheet px-4 text-lg leading-10 whitespace-nowrap text-primary max-md:text-base max-md:leading-10">{number}</span>
        <span className="pb-2"><Status value={state} /></span>
      </div>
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
          <Sheet title="Parties"><Parties parties={parties} /></Sheet>
          {can('intake.register') && <Origin intakeId={intakeRequestId} number={number} openedAt={createdAt} />}
        </div>
        <Sheet title="Team" action={can('matter.assign') && state !== 'closed' && <Button variant="secondary" size="sm" onClick={() => setAdding(true)}><UserPlus /> Add lawyer</Button>}>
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
      {can('matter.assign') && <AssignLawyer matterId={matterId} assigned={members.map((member) => member.membershipId)} open={adding} onOpenChange={setAdding} />}
    </>
  );
}
