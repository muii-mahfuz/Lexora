import { dhakaDate, endOfDhakaDay } from '../src/common/dhaka';

describe('days in Dhaka', () => {
  it('turns over at midnight in Dhaka, which is 18:00 UTC', () => {
    expect(dhakaDate(new Date('2026-12-30T17:59:59.999Z'))).toBe('2026-12-30');
    expect(dhakaDate(new Date('2026-12-30T18:00:00.000Z'))).toBe('2026-12-31');
  });

  it('ends a day one moment before the next', () => {
    expect(endOfDhakaDay('2026-12-30')?.toISOString()).toBe('2026-12-30T17:59:59.999Z');
    expect(endOfDhakaDay('2028-02-29')?.toISOString()).toBe('2028-02-29T17:59:59.999Z');
  });

  it.each(['', '2026-02-30', '2027-02-29', '2026-13-01', '1999-01-01', '30/12/2026', '2026-12-30T10:00'])('refuses %p', (date) => {
    expect(endOfDhakaDay(date)).toBeNull();
  });
});
