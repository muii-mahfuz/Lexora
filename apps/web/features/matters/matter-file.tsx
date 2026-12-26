'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';

import { MatterTab } from '../../components/shared/matter-tab';
import { Facts, FormError, LoadError, PageHeader, SectionTitle, Skeleton } from '../../components/shared/page';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import { Field, Select } from '../../components/ui/field';
import { Dialog } from '../../components/ui/overlay';
import { assignLawyer } from '../../lib/api/matters-api';
import { useFirm } from '../../lib/firm-context';
import { formatDate, initials, sentence } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { keys, useMatter, useMembers } from '../../lib/queries';

const partyKinds = { client: 'Client', opposing: 'Opposing party', related: 'Related party' } as const;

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

export function MatterFile({ matterId }: { matterId: string }) {
  const { orgId, can } = useFirm();
  const matter = useMatter(matterId);
  const [adding, setAdding] = useState(false);
  const back = { label: 'Matters', href: firmPath(orgId, '/matters') };
  if (matter.isError) return <><PageHeader back={back} title="Matter" /><LoadError error={matter.error} what="Matter" onRetry={() => void matter.refetch()} /></>;
  if (!matter.data) return <div role="status"><span className="sr-only">Loading the Matter</span><Skeleton className="h-8 w-72" /><Skeleton className="mt-10 h-72 w-full" /></div>;

  const { number, title, client, state, billingModel, members, parties, createdAt, intakeRequestId, responsibleLawyerId } = matter.data;
  const team = [...members].sort((a, b) => Number(b.membershipId === responsibleLawyerId) - Number(a.membershipId === responsibleLawyerId));
  return (
    <>
      <PageHeader back={back} title={title} detail={`For ${client.name}`} />
      <div className="flex items-end justify-between gap-4 pr-1">
        <MatterTab number={number} size="lg" className="border-b-0 max-md:text-base" />
        <span className="pb-2"><Status value={state} /></span>
      </div>
      <div className="rounded-b-lg border border-t-2 border-t-primary">
        <div className="grid gap-x-12 gap-y-10 p-8 max-md:p-5 lg:grid-cols-[1fr_300px]">
          <div className="grid content-start gap-10">
            <section>
              <SectionTitle action={can('matter.assign') && state !== 'closed' && <Button variant="secondary" size="sm" onClick={() => setAdding(true)}><UserPlus /> Add lawyer</Button>}>Team</SectionTitle>
              <ul className="border-t">
                <AnimatePresence initial={false}>
                  {team.map((member) => {
                    const name = member.membership.identity?.fullName ?? 'Unknown';
                    return (
                      <motion.li key={member.membershipId} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden border-b">
                        <div className="flex min-h-15 items-center gap-3 py-2">
                          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-tint text-sm font-[600] text-primary">{initials(name)}</span>
                          <span><span className="block font-[560]">{name}</span><span className="block text-sm text-muted">{member.membershipId === responsibleLawyerId ? 'Responsible lawyer' : sentence(member.membership.role)}</span></span>
                        </div>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </section>
            <section>
              <SectionTitle>Parties</SectionTitle>
              {parties.length === 0 ? <p className="text-muted">No parties were recorded on the intake request.</p> : (
                <ul className="border-t">{parties.map((party) => <li key={party.id} className="flex min-h-12 items-center justify-between gap-4 border-b py-2"><span className="font-[540]">{party.name}</span><span className="shrink-0 text-sm text-muted">{partyKinds[party.kind]}</span></li>)}</ul>
              )}
            </section>
          </div>
          <Facts className="content-start gap-5" items={[
            { label: 'Client', value: can('client.manage') ? <Link className="text-primary hover:underline" href={firmPath(orgId, `/clients?client=${client.id}`)}>{client.name}</Link> : client.name },
            { label: 'Billing', value: sentence(billingModel) },
            { label: 'Opened', value: formatDate(createdAt) },
            can('intake.register') && { label: 'Came from', value: <Link className="text-primary hover:underline" href={firmPath(orgId, `/intake/${intakeRequestId}`)}>Intake request</Link> },
          ]} />
        </div>
      </div>
      {can('matter.assign') && <AssignLawyer matterId={matterId} assigned={members.map((member) => member.membershipId)} open={adding} onOpenChange={setAdding} />}
    </>
  );
}
