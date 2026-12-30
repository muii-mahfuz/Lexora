import type { ReactNode } from 'react';

import { describeDay, formatLongDay } from '../../lib/due';

/** The rows of one calendar day in Dhaka, under its date in words. */
export function DaySection({ day, children }: { day: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`day-${day}`}>
      <h2 id={`day-${day}`} className="flex flex-wrap items-baseline gap-x-3 border-t bg-sunken px-5 py-2 text-sm font-[600] max-md:px-4">{formatLongDay(day)}<span className="font-normal text-muted">{describeDay(day)}</span></h2>
      <ul>{children}</ul>
    </section>
  );
}

/** Groups rows by day and keeps their order. */
export function byDay<T>(rows: readonly T[], dayOf: (row: T) => string): Array<[day: string, rows: T[]]> {
  const days = new Map<string, T[]>();
  for (const row of rows) {
    const day = dayOf(row);
    const same = days.get(day);
    if (same) same.push(row); else days.set(day, [row]);
  }
  return [...days];
}
