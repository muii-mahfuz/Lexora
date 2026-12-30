// Firms have no time zone setting, so a calendar day is a day in Dhaka (ADR 0015).
// Bangladesh has no daylight saving time.
const OFFSET = '+06:00';
const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' });

/** The calendar day in Dhaka, as YYYY-MM-DD. */
export function dhakaDate(at: Date): string {
  return day.format(at);
}

/** The last moment of a day in Dhaka, or null when the text is not a real date from 2000 to 2099. */
export function endOfDhakaDay(date: string): Date | null {
  if (!/^20\d{2}-\d{2}-\d{2}$/u.test(date)) return null;
  const end = new Date(`${date}T23:59:59.999${OFFSET}`);
  return !Number.isNaN(end.getTime()) && dhakaDate(end) === date ? end : null;
}

/** A clock time in Dhaka as a moment, or null when the day or the time (24-hour HH:MM) is not real. */
export function dhakaTime(date: string, time: string): Date | null {
  return endOfDhakaDay(date) && /^([01]\d|2[0-3]):[0-5]\d$/u.test(time) ? new Date(`${date}T${time}:00${OFFSET}`) : null;
}
