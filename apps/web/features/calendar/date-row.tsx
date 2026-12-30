import Link from 'next/link';
import { CircleAlert } from 'lucide-react';

import { Status } from '../../components/shared/status';
import type { FirmDate } from '../../lib/api/firm-work-api';
import { cn } from '../../lib/cn';
import { formatClock, formatMoment } from '../../lib/due';
import { useFirm } from '../../lib/firm-context';
import { sentence } from '../../lib/format';
import { firmPath } from '../../lib/navigation';
import { kindIcons } from '../matters/court-dates/use-court-dates';

/** A court date in a list for the whole firm, so it also says which Matter it is on. `full` writes out the day. */
export function DateRow({ date, full = false }: { date: FirmDate; full?: boolean }) {
  const { orgId } = useFirm();
  const Icon = kindIcons[date.kind];
  const waiting = date.status === 'scheduled' && new Date(date.startsAt).getTime() < Date.now();
  return (
    <li className={cn('relative flex gap-x-4 gap-y-1 border-t py-3.5 transition-colors duration-120 hover:bg-sunken max-md:flex-wrap max-md:px-4', full ? 'px-6' : 'px-5')}>
      {!full && <time dateTime={date.startsAt} className="w-20 shrink-0 font-[560] tabular-nums max-md:w-auto">{formatClock(date.startsAt)}</time>}
      <div className="min-w-0 flex-1 max-md:basis-full">
        <Link href={firmPath(orgId, `/matters/${date.matter.id}/court-dates?date=${date.id}`)} className="rounded-sm font-[560] break-words outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">{date.title}</Link>
        <p className="text-sm break-words text-muted">{date.matter.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5"><Icon className="size-4" aria-hidden="true" />{sentence(date.kind)}</span>
          {full && <time dateTime={date.startsAt}>{formatMoment(date.startsAt)}</time>}
          {date.case && !full && <span>{date.case.court}</span>}
          {!full && <span>{date.responsible.map((person) => person.name).join(', ')}</span>}
        </p>
      </div>
      {waiting ? <span className="inline-flex shrink-0 items-center gap-1.5 self-center text-sm font-[560] text-amber"><CircleAlert className="size-4" aria-hidden="true" />How did it go?</span>
        : date.status !== 'scheduled' && <span className="shrink-0 self-center"><Status value={date.status} /></span>}
    </li>
  );
}
