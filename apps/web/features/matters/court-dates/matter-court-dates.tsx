'use client';

import { CircleAlert, Pencil, Plus } from 'lucide-react';

import { Empty, ListSheet, LoadError, LoadingRows, NoRows, Sheet } from '../../../components/shared/page';
import { Status } from '../../../components/shared/status';
import { Button } from '../../../components/ui/button';
import { Tabs } from '../../../components/ui/tabs';
import type { CourtCase, CourtDate } from '../../../lib/api/court-dates-api';
import { describeDay, dhakaParts, formatClock, formatLongDay } from '../../../lib/due';
import { sentence } from '../../../lib/format';
import { useCases, useEvents, useMatterWork } from '../../../lib/queries';
import { useUrlState } from '../../../lib/use-url-state';
import { CaseForm } from './case-form';
import { EventForm } from './event-form';
import { EventPanel } from './event-panel';
import { kindIcons } from './use-court-dates';

type View = 'upcoming' | 'past' | 'cancelled';
const nothing: Record<View, string> = { upcoming: 'Nothing is coming up', past: 'Nothing has taken place yet', cancelled: 'No cancelled dates' };

function EventRow({ event, onOpen }: { event: CourtDate; onOpen: () => void }) {
  const Icon = kindIcons[event.kind];
  const waiting = event.status === 'scheduled' && new Date(event.startsAt).getTime() < Date.now();
  return (
    <li className="relative flex gap-x-4 gap-y-1 border-t px-5 py-3.5 transition-colors duration-120 hover:bg-sunken max-md:flex-wrap max-md:px-4">
      <time dateTime={event.startsAt} className="w-20 shrink-0 font-[560] tabular-nums max-md:w-auto">{formatClock(event.startsAt)}</time>
      <div className="min-w-0 flex-1 max-md:basis-full">
        <button type="button" onClick={onOpen} className="rounded-sm text-left font-[560] break-words outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">{event.title}</button>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5"><Icon className="size-4" aria-hidden="true" />{sentence(event.kind)}</span>
          {event.case && <span>{event.case.title}</span>}
          <span>{event.responsible.map((person) => person.name).join(', ')}</span>
        </p>
      </div>
      {waiting ? <span className="inline-flex shrink-0 items-center gap-1.5 self-center text-sm font-[560] text-amber"><CircleAlert className="size-4" aria-hidden="true" />How did it go?</span>
        : event.status !== 'scheduled' && <span className="shrink-0 self-center"><Status value={event.status} /></span>}
    </li>
  );
}

function CaseList({ cases, canWork, onAdd, onEdit }: { cases: CourtCase[]; canWork: boolean; onAdd: () => void; onEdit: (id: string) => void }) {
  return (
    <Sheet title="Cases" flush action={canWork && <Button size="sm" variant="secondary" onClick={onAdd}><Plus /> Add case</Button>}>
      {cases.length === 0 ? <p className="px-6 pb-6 text-muted max-md:px-4">No court case yet. A hearing needs one.</p> : (
        <ul>
          {cases.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 border-t py-3.5 pr-3 pl-6 first:border-t-0 max-md:pl-4">
              <div className="min-w-0">
                <p className="font-[560] break-words">{item.title}</p>
                <p className="text-sm break-words text-muted">{item.caseNumber}</p>
                <p className="text-sm break-words text-muted">{item.court}</p>
                {item.status === 'closed' && <span className="mt-1.5 inline-block"><Status value="closed" /></span>}
              </div>
              {canWork && <Button variant="ghost" size="icon" aria-label={`Edit ${item.title}`} onClick={() => onEdit(item.id)}><Pencil /></Button>}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

export function MatterCourtDates({ matterId }: { matterId: string }) {
  const { matter, canWork } = useMatterWork(matterId);
  const events = useEvents(matterId);
  const cases = useCases(matterId);
  const [params, setParams] = useUrlState();
  if (!matter) return null; // MatterFrame shows loading and errors.
  const failed = [events, cases].find((query) => query.isError);
  if (failed) return <LoadError error={failed.error} what="court dates" onRetry={() => { void events.refetch(); void cases.refetch(); }} />;
  if (!events.data || !cases.data) return <LoadingRows label="Loading court dates" />;

  const all = events.data;
  const view = (['past', 'cancelled'].find((item) => item === params.get('view')) ?? 'upcoming') as View;
  const lists: Record<View, CourtDate[]> = {
    upcoming: all.filter((event) => event.status === 'scheduled'),
    past: all.filter((event) => event.status === 'completed' || event.status === 'missed').reverse(),
    cancelled: all.filter((event) => event.status === 'cancelled').reverse(),
  };
  const days = new Map<string, CourtDate[]>();
  for (const event of lists[view]) {
    const { date } = dhakaParts(event.startsAt);
    days.set(date, [...(days.get(date) ?? []), event]);
  }
  const editing = params.get('edit') === '1';
  const chosen = all.find((event) => event.id === params.get('date'));
  const chosenCase = cases.data.find((item) => item.id === params.get('case'));
  const add = canWork && <Button size="sm" onClick={() => setParams({ new: 'date' })}><Plus /> Add date</Button>;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      {all.length === 0 ? (
        <Empty title="No court dates yet" action={add}>{canWork ? 'Add the next hearing, meeting or deadline, and who will handle it.' : 'Hearings, meetings and deadlines of this Matter will show here.'}</Empty>
      ) : (
        <ListSheet
          filters={<Tabs<View> label="Filter court dates" value={view} onChange={(next) => setParams({ view: next === 'upcoming' ? null : next })} items={[
            { value: 'upcoming', label: 'Upcoming', count: lists.upcoming.length },
            { value: 'past', label: 'Past', count: lists.past.length },
            { value: 'cancelled', label: 'Cancelled', count: lists.cancelled.length },
          ]} />}
          search={add}>
          {days.size === 0 ? <NoRows title={nothing[view]} /> : [...days].map(([day, onDay]) => (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="flex flex-wrap items-baseline gap-x-3 border-t bg-sunken px-5 py-2 text-sm font-[600] max-md:px-4">{formatLongDay(day)}<span className="font-normal text-muted">{describeDay(day)}</span></h2>
              <ul>{onDay.map((event) => <EventRow key={event.id} event={event} onOpen={() => setParams({ date: event.id }, { push: true })} />)}</ul>
            </section>
          ))}
        </ListSheet>
      )}
      <CaseList cases={cases.data} canWork={canWork} onAdd={() => setParams({ new: 'case' })} onEdit={(id) => setParams({ case: id })} />
      <EventPanel matterId={matterId} event={editing ? undefined : chosen} canWork={canWork} onClose={() => setParams({ date: null })} onEdit={() => setParams({ edit: '1' })} />
      {canWork && (
        <>
          <EventForm key={editing ? `date-${chosen?.id}` : 'new-date'} matter={matter} cases={cases.data} event={editing ? chosen : undefined} open={params.get('new') === 'date' || (editing && Boolean(chosen))} onOpenChange={(open) => { if (!open) setParams({ new: null, edit: null }); }} />
          <CaseForm key={chosenCase ? `case-${chosenCase.id}` : 'new-case'} matter={matter} courtCase={chosenCase} open={params.get('new') === 'case' || Boolean(chosenCase)} onOpenChange={(open) => { if (!open) setParams({ new: null, case: null }); }} />
        </>
      )}
    </div>
  );
}
