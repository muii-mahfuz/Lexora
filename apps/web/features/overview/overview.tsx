'use client';

import { ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { CountUp } from '../../components/shared/count-up';
import { MatterTab } from '../../components/shared/matter-tab';
import { Empty, LoadError, LoadingRows, PageHeader, SectionTitle } from '../../components/shared/page';
import { Status } from '../../components/shared/status';
import { useFirm } from '../../lib/firm-context';
import { formatRelative, sentence } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { useIntakes, useInvitations, useMatters, useMembers } from '../../lib/queries';

interface Waiting { id: string; title: string; ask: string; since: string | null; href: string; status: string }

function WaitingRow({ item }: { item: Waiting }) {
  return (
    <motion.li layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden border-b">
      <Link href={item.href} className="group flex min-h-16 items-center gap-4 px-3 py-3 transition-colors duration-120 hover:bg-sunken focus-visible:-outline-offset-2">
        <span className="min-w-0 flex-1">
          <span className="block font-[580] break-words">{item.title}</span>
          <span className="block text-sm text-muted">{item.ask}{item.since && <span className="max-md:hidden">, {formatRelative(item.since)}</span>}</span>
        </span>
        <span className="max-md:hidden"><Status value={item.status} /></span>
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted transition-transform duration-120 group-hover:translate-x-0.5" />
      </Link>
    </motion.li>
  );
}

function Stage({ label, value, href, last }: { label: string; value: number; href: string; last?: boolean }) {
  return (
    <li className="relative">
      {!last && <ChevronRight aria-hidden="true" className="absolute top-1/2 -right-2.5 z-10 size-5 -translate-y-1/2 rounded-full bg-bg text-muted max-md:hidden" />}
      <Link href={href} className="block h-full border-line px-5 py-4 transition-colors duration-120 hover:bg-sunken focus-visible:-outline-offset-2">
        <span className="type-title block text-3xl tabular-nums"><CountUp value={value} /></span>
        <span className="mt-1 block text-sm text-muted">{label}</span>
      </Link>
    </li>
  );
}

export function Overview() {
  const { orgId, firm, can } = useFirm();
  const intakes = useIntakes(); const matters = useMatters(); const invitations = useInvitations(); const members = useMembers();
  const path = (rest: string) => firmPath(orgId, rest);
  const used = [intakes, matters, invitations, members].filter((query) => query.isEnabled);
  const failed = used.find((query) => query.isError);
  const loading = used.some((query) => query.isPending);

  const waiting: Waiting[] = [];
  for (const row of intakes.data ?? []) {
    const item = { id: row.id, title: row.applicantName, since: row.updatedAt, href: path(`/intake/${row.id}`), status: row.state };
    if (row.state === 'awaiting_approval' && can('intake.decide')) waiting.unshift({ ...item, ask: 'Decide whether to take this request' });
    // For partners, checks are intake's work; the counts below still link to them.
    else if (row.state === 'submitted' && !can('intake.decide')) waiting.push({ ...item, ask: 'Search for conflicts' });
    else if (row.state === 'conflict_check' && !can('intake.decide')) waiting.push({ ...item, ask: 'Record the conflict result' });
  }
  for (const row of invitations.data ?? []) {
    const item = { id: row.id, title: row.email, since: null, status: row.status };
    if (row.status === 'awaiting_approval' && row.approval?.requesterId !== firm.membershipId && can('role.approve_privileged')) {
      waiting.push({ ...item, ask: `Approve a new ${sentence(row.role).toLowerCase()}`, href: path('/members?view=approvals') });
    } else if (row.status === 'expired') waiting.push({ ...item, ask: 'Resend an expired invitation', href: path('/members?view=invitations') });
  }

  const count = (state: string) => intakes.data?.filter((row) => row.state === state).length ?? 0;
  const openMatters = matters.data?.filter((row) => row.state === 'open') ?? [];
  const lawyerView = can('matter.view') && !can('matter.view_all');
  const nothingBuilt = used.length === 0;

  let title: ReactNode = 'Overview';
  let detail: ReactNode;
  if (!loading && !failed && !nothingBuilt) {
    if (lawyerView) title = openMatters.length === 1 ? 'You have 1 open Matter' : openMatters.length ? `You have ${openMatters.length} open Matters` : 'No open Matters yet';
    else title = waiting.length === 0 ? 'Nothing is waiting for you' : waiting.length === 1 ? '1 thing needs you' : `${waiting.length} things need you`;
    if (!lawyerView && waiting.length === 0) detail = 'New requests and approvals appear here as they come in.';
  }

  return (
    <>
      <PageHeader title={title} detail={detail} />
      {failed ? <LoadError error={failed.error} what="your overview" onRetry={() => used.forEach((query) => void query.refetch())} />
        : loading ? <LoadingRows label="Loading your overview" />
          : nothingBuilt ? (
            <Empty title={`You are signed in as ${sentence(firm.role).toLowerCase()}`}>Lexora has no tools for this role yet. Your access to {firm.organizationName} is active and will open them when they arrive.</Empty>
          ) : (
            <div className="grid gap-10">
              {waiting.length > 0 && <ul aria-label="Waiting for you" className="border-t"><AnimatePresence initial={false}>{waiting.map((item) => <WaitingRow key={item.id} item={item} />)}</AnimatePresence></ul>}

              {intakes.data && (
                <section aria-labelledby="flow">
                  <SectionTitle><span id="flow">From request to Matter</span></SectionTitle>
                  <ol className={`grid overflow-hidden rounded-lg border max-md:grid-cols-2 max-md:[&>li:nth-child(even)]:border-l max-md:[&>li:nth-child(n+3)]:border-t md:[&>li+li]:border-l ${matters.data ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
                    <Stage label="New requests" value={count('submitted')} href={path('/intake?view=submitted')} />
                    <Stage label="Checking conflicts" value={count('conflict_check')} href={path('/intake?view=conflict_check')} />
                    <Stage label="Awaiting decision" value={count('awaiting_approval')} href={path('/intake?view=awaiting_approval')} last={!matters.data} />
                    {matters.data && <Stage label="Open Matters" value={openMatters.length} href={path('/matters')} last />}
                  </ol>
                </section>
              )}

              {!intakes.data && members.data && invitations.data && (
                <section aria-labelledby="people">
                  <SectionTitle><span id="people">People in {firm.organizationName}</span></SectionTitle>
                  <ul className="grid grid-cols-3 overflow-hidden rounded-lg border [&>li+li]:border-l">
                    <Stage label="Active" value={members.data.filter((row) => row.state === 'active').length} href={path('/members')} last />
                    <Stage label="Invited" value={invitations.data.filter((row) => row.status === 'sent').length} href={path('/members?view=invitations')} last />
                    <Stage label="Awaiting approval" value={invitations.data.filter((row) => row.status === 'awaiting_approval').length} href={path('/members?view=approvals')} last />
                  </ul>
                </section>
              )}

              {matters.data && (matters.data.length > 0 ? (
                <section aria-labelledby="recent">
                  <SectionTitle action={matters.data.length > 5 && <Link href={path('/matters')} className="text-sm text-primary hover:underline">All Matters</Link>}><span id="recent">{lawyerView ? 'Your Matters' : 'Latest Matters'}</span></SectionTitle>
                  <ul className="border-t">
                    {matters.data.slice(0, 5).map((row) => (
                      <li key={row.id} className="border-b">
                        <Link href={path(`/matters/${row.id}`)} className="flex min-h-15 items-center gap-x-5 gap-y-1.5 px-3 py-3 transition-colors duration-120 hover:bg-sunken focus-visible:-outline-offset-2 max-md:flex-wrap">
                          <MatterTab number={row.number} />
                          <span className="min-w-0 flex-1 max-md:basis-full"><span className="font-[560]">{row.title}</span> <span className="text-muted max-md:block">for {row.client.name}</span></span>
                          <Status value={row.state} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : lawyerView && <Empty title="No Matters are assigned to you">A Managing Partner assigns you when a request is accepted. It will show up here.</Empty>)}
            </div>
          )}
    </>
  );
}
