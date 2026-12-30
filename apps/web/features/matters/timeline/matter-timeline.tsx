'use client';

import { useState } from 'react';

import { byDay, DaySection } from '../../../components/shared/day';
import { ListSheet, LoadError, LoadingRows, NoRows } from '../../../components/shared/page';
import { Button } from '../../../components/ui/button';
import { Tabs } from '../../../components/ui/tabs';
import { dhakaParts } from '../../../lib/due';
import { useMatterWork, useTimeline } from '../../../lib/queries';
import { useUrlState } from '../../../lib/use-url-state';
import { groupOf, TimelineRow, type TimelineGroup } from './timeline-row';

type View = 'all' | TimelineGroup;
const views: Array<{ value: View; label: string }> = [
  { value: 'all', label: 'Everything' }, { value: 'documents', label: 'Documents' }, { value: 'tasks', label: 'Tasks' }, { value: 'dates', label: 'Court dates' }, { value: 'notes', label: 'Notes' },
];
const STEP = 50;

export function MatterTimeline({ matterId }: { matterId: string }) {
  const { matter } = useMatterWork(matterId);
  const timeline = useTimeline(matterId);
  const [params, setParams] = useUrlState();
  const [shown, setShown] = useState(STEP);
  if (!matter) return null; // MatterFrame shows loading and errors.
  if (timeline.isError) return <LoadError error={timeline.error} what="the timeline" onRetry={() => void timeline.refetch()} />;
  if (!timeline.data) return <LoadingRows label="Loading the timeline" />;
  const view = views.find(({ value }) => value === params.get('view'))?.value ?? 'all';
  const entries = timeline.data.filter((entry) => view === 'all' || groupOf(entry) === view);
  return (
    <ListSheet filters={<Tabs<View> label="Filter the timeline" value={view} onChange={(next) => { setShown(STEP); setParams({ view: next === 'all' ? null : next }); }} items={views} />}>
      {entries.length === 0 ? <NoRows title="Nothing here yet" action={<Button variant="secondary" onClick={() => setParams({ view: null })}>Show everything</Button>} />
        : byDay(entries.slice(0, shown), (entry) => dhakaParts(entry.at).date).map(([day, rows]) => (
          <DaySection key={day} day={day}>{rows.map((entry) => <TimelineRow key={entry.id} matterId={matterId} entry={entry} />)}</DaySection>
        ))}
      {entries.length > shown && <div className="border-t p-4"><Button variant="secondary" onClick={() => setShown((now) => now + STEP)}>Show older ({entries.length - shown})</Button></div>}
    </ListSheet>
  );
}
