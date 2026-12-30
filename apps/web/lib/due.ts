// A due day is a calendar day in Dhaka, written YYYY-MM-DD, wherever the reader is (ADR 0015).
const dhakaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' });
const written = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const midnight = (day: string) => new Date(`${day}T00:00:00Z`).getTime();

export function todayInDhaka(now = new Date()): string {
  return dhakaDay.format(now);
}

/** The day this many days later, or earlier when it is negative. */
export function addDays(day: string, days: number): string {
  return new Date(midnight(day) + days * 86_400_000).toISOString().slice(0, 10);
}

/** "14 Jan 2027" */
export function formatDay(day: string): string {
  return written.format(midnight(day));
}

export function daysUntil(day: string, today = todayInDhaka()): number {
  return Math.round((midnight(day) - midnight(today)) / 86_400_000);
}

/** The due day in words, so that lateness never depends on colour alone. */
export function describeDue(day: string, today = todayInDhaka()): { label: string; tone: 'late' | 'soon' | 'later' } {
  const days = daysUntil(day, today);
  if (days < 0) return { label: `Overdue ${-days} ${days === -1 ? 'day' : 'days'}`, tone: 'late' };
  if (days === 0) return { label: 'Due today', tone: 'soon' };
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon' };
  return { label: `Due ${formatDay(day)}`, tone: 'later' };
}

// A court date is a moment, always read on a clock in Dhaka.
const dhakaHours = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit', hourCycle: 'h12' });
const heading = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** What the date and time fields of a form need. */
export function dhakaParts(at: string): { date: string; time: string } {
  return { date: dhakaDay.format(new Date(at)), time: dhakaHours.format(new Date(at)) };
}

/** "10:30 am" */
export function formatClock(at: string): string {
  return clock.format(new Date(at));
}

/** "14 Jan 2027, 10:30 am" */
export function formatMoment(at: string): string {
  return `${formatDay(dhakaParts(at).date)}, ${formatClock(at)}`;
}

/** "Thursday 14 January 2027" */
export function formatLongDay(day: string): string {
  return heading.format(midnight(day)).replace(',', '');
}

/** "Today", "In 3 days", "2 days ago". Empty when it is too far off to count in days. */
export function describeDay(day: string, today = todayInDhaka()): string {
  const days = daysUntil(day, today);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days === -1) return 'Yesterday';
  if (Math.abs(days) > 60) return '';
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

/** A real day from 2000 to 2099, as the server takes it. */
export function isDay(text: string): boolean {
  return /^20\d{2}-\d{2}-\d{2}$/u.test(text) && !Number.isNaN(midnight(text)) && new Date(midnight(text)).toISOString().startsWith(text);
}
