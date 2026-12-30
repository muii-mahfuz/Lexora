import { CalendarClock, CircleAlert, Clock } from 'lucide-react';

import { cn } from '../../lib/cn';
import { describeDue } from '../../lib/due';

/** When something is due: an icon, words, and only then a colour. */
export function Due({ day }: { day: string }) {
  const { label, tone } = describeDue(day);
  const Icon = tone === 'late' ? CircleAlert : tone === 'soon' ? Clock : CalendarClock;
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap', tone === 'late' ? 'font-[560] text-red' : tone === 'soon' ? 'font-[560] text-amber' : 'text-muted')}>
      <Icon className="size-4 shrink-0" aria-hidden="true" />{label}
    </span>
  );
}
