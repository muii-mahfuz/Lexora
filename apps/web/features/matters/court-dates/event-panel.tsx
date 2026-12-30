'use client';

import { Pencil } from 'lucide-react';
import { useState } from 'react';

import { Facts } from '../../../components/shared/page';
import { Status } from '../../../components/shared/status';
import { Button } from '../../../components/ui/button';
import { Field, Select } from '../../../components/ui/field';
import { Panel } from '../../../components/ui/overlay';
import type { CourtDate, EventStatus } from '../../../lib/api/court-dates-api';
import { describeDay, dhakaParts, formatMoment } from '../../../lib/due';
import { formatDate, sentence } from '../../../lib/format';
import { useEventStatus } from './use-court-dates';

const statuses: EventStatus[] = ['scheduled', 'completed', 'missed', 'cancelled'];

export function EventPanel({ matterId, event, canWork, onClose, onEdit }: { matterId: string; event: CourtDate | undefined; canWork: boolean; onClose: () => void; onEdit: () => void }) {
  const change = useEventStatus(matterId);
  // Keeps the last date on screen while the panel slides away.
  const [last, setLast] = useState(event);
  if (event && event !== last) setLast(event);
  const shown = event ?? last;
  if (!shown) return null;
  const away = describeDay(dhakaParts(shown.startsAt).date).toLowerCase();
  return (
    <Panel reading open={Boolean(event)} onOpenChange={(next) => { if (!next) onClose(); }} title={shown.title} description={`${sentence(shown.kind)}, added by ${shown.creator.name} on ${formatDate(shown.createdAt)}`}
      footer={canWork ? <><span /><Button variant="secondary" onClick={onEdit}><Pencil /> Edit {shown.kind}</Button></> : undefined}>
      <div className="grid gap-7">
        <Facts items={[
          { label: 'When', value: <><span className="font-[560]">{formatMoment(shown.startsAt)}</span> {away && <span className="text-muted">({away})</span>}</> },
          shown.case && { label: 'Case', value: <>{shown.case.title}<span className="block text-sm text-muted">{shown.case.caseNumber}, {shown.case.court}</span></> },
          { label: 'Who will handle it', value: shown.responsible.map((person) => person.name).join(', ') },
          !canWork && { label: 'Status', value: <Status value={shown.status} /> },
        ]} />
        {canWork && (
          <Field label="Status" hint="Saved as soon as you change it.">{(props) => (
            <Select {...props} value={change.isPending ? change.variables.status : shown.status} disabled={change.isPending} onChange={(chosen) => change.mutate({ event: shown, status: chosen.target.value as EventStatus })}>
              {statuses.map((status) => <option key={status} value={status}>{sentence(status)}</option>)}
            </Select>
          )}</Field>
        )}
      </div>
    </Panel>
  );
}
