'use client';

import { ArrowRight, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';

import { MatterTab } from '../../components/shared/matter-tab';
import { Empty, LoadError, LoadingRows, PageHeader, Sheet } from '../../components/shared/page';
import { Status } from '../../components/shared/status';
import { Button } from '../../components/ui/button';
import type { MatterRow } from '../../lib/api/matters-api';
import { useFirm } from '../../lib/firm-context';
import { formatDate, formatRelative, sentence } from '../../lib/format';
import { daysUntil, todayInDhaka } from '../../lib/due';
import { firmPath } from '../../lib/navigation';
import { useFirmTasks, useIntakes, useInvitations, useMatters, useMembers, useNearDates } from '../../lib/queries';
import { waitingFor, type Waiting } from '../../lib/waiting';
import { DateRow } from '../calendar/date-row';
import { FirmTaskRow } from '../tasks/firm-task-row';

/** How many rows a section shows before its full page takes over. */
const SHOWN = 5;
const SHOWN_WAITING = 8;

function WaitingRow({ item, href }: { item: Waiting; href: string }) {
  return (
    <li className="border-t">
      <Link href={href} className="group flex min-h-17 items-center gap-4 px-6 py-3 transition-colors duration-120 hover:bg-sunken focus-visible:-outline-offset-2 max-md:px-4">
        <span className="min-w-0 flex-1">
          <span className="block font-[600] break-words">{item.title}</span>
          <span className={`flex items-start gap-1.5 text-sm ${item.alert ? 'text-amber' : 'text-muted'}`}>
            {item.alert && <TriangleAlert className="mt-[3px] size-3.5 shrink-0" aria-hidden="true" />}
            <span>{item.detail}{item.since && ` ${formatRelative(item.since)}`}</span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-[560] text-primary">{item.action}<ArrowRight aria-hidden="true" className="size-4 transition-transform duration-120 group-hover:translate-x-0.5" /></span>
      </Link>
    </li>
  );
}

function Counts({ items }: { items: Array<{ label: string; value: number; href: string }> }) {
  return (
    <ol>
      {items.map((item) => (
        <li key={item.label} className="border-t">
          <Link href={item.href} className="flex min-h-13 items-center gap-4 px-6 transition-colors duration-120 last:rounded-b-xl hover:bg-sunken focus-visible:-outline-offset-2 max-md:px-4">
            <span className="flex-1">{item.label}</span>
            <span className={`text-xl font-[640] tabular-nums ${item.value === 0 ? 'text-muted' : ''}`}>{item.value}</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Who carries how much, before a partner hands out the next Matter. */
function Workload({ matters }: { matters: MatterRow[] }) {
  const load = new Map<string, { name: string; count: number }>();
  for (const row of matters) {
    const entry = load.get(row.responsibleLawyerId) ?? { name: row.responsibleLawyer.identity?.fullName ?? 'Unknown', count: 0 };
    load.set(row.responsibleLawyerId, { ...entry, count: entry.count + 1 });
  }
  const rows = [...load.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const most = rows[0]?.count ?? 1;
  return (
    <ul className="grid gap-3.5">
      {rows.map((row) => (
        <li key={row.name}>
          <span className="flex justify-between gap-4 text-sm"><span className="min-w-0 truncate">{row.name}</span><span className="tabular-nums">{row.count}</span></span>
          <span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-primary" style={{ width: `${(row.count / most) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

export function Overview() {
  const { orgId, firm, can } = useFirm();
  const [all, setAll] = useState(false);
  const intakes = useIntakes(); const matters = useMatters(); const invitations = useInvitations(); const members = useMembers(); const tasks = useFirmTasks(); const dates = useNearDates();
  const path = (rest: string) => firmPath(orgId, rest);
  const used = [intakes, matters, invitations, members, tasks, dates].filter((query) => query.isEnabled);
  const failed = used.find((query) => query.isError);
  const loading = used.some((query) => query.isPending);

  const waiting = waitingFor({ intakes: intakes.data, invitations: invitations.data, tasks: tasks.data, dates: dates.data, can, membershipId: firm.membershipId });
  const count = (state: string) => intakes.data?.filter((row) => row.state === state).length ?? 0;
  const invited = (status: string) => invitations.data?.filter((row) => row.status === status).length ?? 0;
  const openMatters = matters.data?.filter((row) => row.state === 'open') ?? [];
  const lawyerView = can('matter.view') && !can('matter.view_all');
  const nothingBuilt = used.length === 0;

  let title: ReactNode = 'Overview';
  let detail: ReactNode;
  if (!loading && !failed && !nothingBuilt) {
    title = waiting.length === 0 ? 'Nothing is waiting for you' : waiting.length === 1 ? '1 thing needs you' : `${waiting.length} things need you`;
    if (lawyerView) detail = openMatters.length ? `You have ${openMatters.length} open ${openMatters.length === 1 ? 'Matter' : 'Matters'}.` : undefined;
    else if (waiting.length === 0) detail = 'New requests and approvals appear here as they come in.';
  }

  const recent = matters.data?.slice(0, SHOWN) ?? [];
  const today = todayInDhaka();
  const asked = new Set(waiting.map((item) => item.id));
  // A partner follows everyone's work. A lawyer sees what is theirs.
  const dueSoon = tasks.data?.filter((task) => !asked.has(task.id) && daysUntil(task.dueOn, today) <= 7 && (!lawyerView || task.assignee.id === firm.membershipId)) ?? [];
  const ahead = dates.data?.filter((date) => date.status === 'scheduled' && new Date(date.startsAt).getTime() >= Date.now()) ?? [];
  const link = (to: string, label: string) => <Link href={path(to)} className="rounded-sm text-sm text-primary hover:underline">{label}</Link>;
  const main = <>
    {waiting.length > 0 && (
      <Sheet flush title="Waiting for you">
        <ul aria-label="Waiting for you">{(all ? waiting : waiting.slice(0, SHOWN_WAITING)).map((item) => <WaitingRow key={item.id} item={item} href={path(item.path)} />)}</ul>
        {waiting.length > SHOWN_WAITING && <div className="border-t px-3 py-2"><Button variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${waiting.length}`}</Button></div>}
      </Sheet>
    )}
    {ahead.length > 0 && <Sheet flush title="Next 14 days" action={link('/calendar', 'Calendar')}><ul>{ahead.slice(0, SHOWN).map((date) => <DateRow key={date.id} date={date} full />)}</ul></Sheet>}
    {dueSoon.length > 0 && <Sheet flush title={lawyerView ? 'Your tasks this week' : 'Late or due this week'} action={link(lawyerView ? '/tasks' : '/tasks?view=everyone', 'All tasks')}><ul>{dueSoon.slice(0, SHOWN).map((task) => <FirmTaskRow key={task.id} task={task} />)}</ul></Sheet>}
    {recent.length > 0 && (
      <Sheet flush title={lawyerView ? 'Your Matters' : 'Latest Matters'} action={(matters.data?.length ?? 0) > recent.length && link('/matters', 'All Matters')}>
        <ul>
          {recent.map((row) => (
            <li key={row.id} className="border-t">
              <Link href={path(`/matters/${row.id}`)} className="flex min-h-17 items-center gap-x-5 gap-y-2 px-6 py-3 transition-colors duration-120 hover:bg-sunken focus-visible:-outline-offset-2 max-md:flex-wrap max-md:px-4">
                <span className="min-w-0 flex-1 max-md:basis-full">
                  <span className="block font-[600]">{row.title}</span>
                  <span className="block text-sm text-muted">{row.client.name}{lawyerView ? `, ${row.responsibleLawyerId === firm.membershipId ? 'led by you' : `led by ${row.responsibleLawyer.identity?.fullName ?? 'another lawyer'}`}` : `, opened ${formatDate(row.createdAt)}`}</span>
                </span>
                <MatterTab number={row.number} />
                <span className="md:w-20"><Status value={row.state} /></span>
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    )}
    {matters.data?.length === 0 && lawyerView && <Empty title="No Matters are assigned to you">A Managing Partner assigns you when a request is accepted. It will show up here.</Empty>}
  </>;
  const side = intakes.data ? <>
    <Sheet flush title="From request to Matter">
      <Counts items={[
        { label: 'New requests', value: count('submitted'), href: path('/intake?view=submitted') },
        { label: 'Checking conflicts', value: count('conflict_check'), href: path('/intake?view=conflict_check') },
        { label: 'Awaiting decision', value: count('awaiting_approval'), href: path('/intake?view=awaiting_approval') },
        ...(matters.data ? [{ label: 'Open Matters', value: openMatters.length, href: path('/matters?view=open') }] : []),
      ]} />
    </Sheet>
    {can('matter.view_all') && openMatters.length > 0 && <Sheet title="Open Matters by lawyer"><Workload matters={openMatters} /></Sheet>}
  </> : members.data && invitations.data ? (
    <Sheet flush title="People">
      <Counts items={[
        { label: 'Active members', value: members.data.filter((row) => row.state === 'active').length, href: path('/members') },
        { label: 'Invited, not joined yet', value: invited('sent'), href: path('/members?view=invitations') },
        { label: 'Awaiting approval', value: invited('awaiting_approval'), href: path('/members?view=approvals') },
      ]} />
    </Sheet>
  ) : null;
  const hasMain = waiting.length > 0 || ahead.length > 0 || dueSoon.length > 0 || recent.length > 0 || (lawyerView && matters.data?.length === 0);

  return (
    <>
      <PageHeader title={title} detail={detail} />
      {failed ? <LoadError error={failed.error} what="your overview" onRetry={() => used.forEach((query) => void query.refetch())} />
        : loading ? <LoadingRows label="Loading your overview" />
          : nothingBuilt ? (
            <Empty title={`You are signed in as ${sentence(firm.role).toLowerCase()}`}>Lexora has no tools for this role yet. Your access to {firm.organizationName} is active and will open them when they arrive.</Empty>
          ) : (
            <div className={side && hasMain ? 'grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]' : 'grid gap-6'}>
              {hasMain && <div className="grid min-w-0 gap-6">{main}</div>}
              {side && <div className="grid gap-6 md:max-xl:grid-cols-2 md:max-xl:items-start">{side}</div>}
            </div>
          )}
    </>
  );
}
