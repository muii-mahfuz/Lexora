// A due day is a calendar day in Dhaka, written YYYY-MM-DD, wherever the reader is (ADR 0015).
const dhakaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' });
const written = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const midnight = (day: string) => new Date(`${day}T00:00:00Z`).getTime();

export function todayInDhaka(now = new Date()): string {
  return dhakaDay.format(now);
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
