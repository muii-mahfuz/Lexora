'use client';

import { Check, ChevronLeft, ChevronRight } from 'lucide-react';

import { byDay, DaySection } from '../../components/shared/day';
import { Empty, ListSheet, LoadError, LoadingRows, NoRows, PageHeader } from '../../components/shared/page';
import { Button } from '../../components/ui/button';
import { Tabs } from '../../components/ui/tabs';
import type { EventKind } from '../../lib/api/court-dates-api';
import { cn } from '../../lib/cn';
import { addDays, dhakaParts, formatDay, isDay, todayInDhaka } from '../../lib/due';
import { useFirm } from '../../lib/firm-context';
import { useFirmDates } from '../../lib/queries';
import { useUrlState } from '../../lib/use-url-state';
import { DateRow } from './date-row';

const SPAN = 30;
type View = 'all' | EventKind;
const views: Array<{ value: View; label: string }> = [{ value: 'all', label: 'All' }, { value: 'hearing', label: 'Hearings' }, { value: 'meeting', label: 'Meetings' }, { value: 'deadline', label: 'Deadlines' }];

/** Thirty days at a time, as a list by day on every screen size. */
export function Calendar() {
  const { firm, can } = useFirm();
  const [params, setParams] = useUrlState();
  const today = todayInDhaka();
  const asked = params.get('from');
  const from = asked && isDay(asked) ? asked : today;
  const to = addDays(from, SPAN - 1);
  const dates = useFirmDates(from, to);
  const view = views.find(({ value }) => value === params.get('kind'))?.value ?? 'all';
  const mine = params.get('mine') === '1';
  const go = (day: string) => setParams({ from: day === today ? null : day });
  const header = <PageHeader title="Calendar" detail="Hearings, meetings and deadlines of every Matter you can open." />;
  if (!can('matter.view')) return <>{header}<Empty title="No court dates for your role">Court dates belong to Matters, and your role does not open them.</Empty></>;

  const rows = (dates.data ?? []).filter((date) => (view === 'all' || date.kind === view) && (!mine || date.responsible.some((person) => person.id === firm.membershipId)));
  const filtered = view !== 'all' || mine;
  return (
    <>
      {header}
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex gap-1">
          <Button variant="secondary" size="icon" aria-label={`Earlier ${SPAN} days`} onClick={() => go(addDays(from, -SPAN))}><ChevronLeft /></Button>
          <Button variant="secondary" size="icon" aria-label={`Later ${SPAN} days`} onClick={() => go(addDays(from, SPAN))}><ChevronRight /></Button>
        </div>
        <p role="status" className="type-title text-lg max-md:text-base">{formatDay(from)} to {formatDay(to)}</p>
        {from !== today && <Button variant="ghost" size="sm" onClick={() => go(today)}>Back to today</Button>}
      </div>
      {dates.isError ? <LoadError error={dates.error} what="the calendar" onRetry={() => void dates.refetch()} />
        : !dates.data ? <LoadingRows label="Loading the calendar" /> : (
          <ListSheet
            filters={<Tabs<View> label="Filter by kind" value={view} onChange={(next) => setParams({ kind: next === 'all' ? null : next })} items={views} />}
            search={<Button variant="secondary" aria-pressed={mine} className={mine ? 'border-primary bg-tint text-primary' : undefined} onClick={() => setParams({ mine: mine ? null : '1' })}>{mine && <Check />}Only mine</Button>}>
            <div className={cn('transition-opacity duration-120', dates.isPlaceholderData && 'opacity-50')} aria-busy={dates.isPlaceholderData || undefined}>
              {rows.length === 0 ? <NoRows title={filtered ? 'Nothing matches in these 30 days' : 'Nothing is planned in these 30 days'} action={filtered ? <Button variant="secondary" onClick={() => setParams({ kind: null, mine: null })}>Show every date</Button> : <Button variant="secondary" onClick={() => go(addDays(from, SPAN))}>Look at the next 30 days</Button>} />
                : byDay(rows, (date) => dhakaParts(date.startsAt).date).map(([day, onDay]) => <DaySection key={day} day={day}>{onDay.map((date) => <DateRow key={date.id} date={date} />)}</DaySection>)}
            </div>
          </ListSheet>
        )}
    </>
  );
}
