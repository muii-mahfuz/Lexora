import assert from 'node:assert/strict';
import { test } from 'node:test';

import { describeDay, describeDue, dhakaParts, formatDay, formatLongDay, formatMoment, todayInDhaka } from '../lib/due.ts';

test('today changes at midnight in Dhaka, not in UTC', () => {
  assert.equal(todayInDhaka(new Date('2026-12-30T17:59:59Z')), '2026-12-30');
  assert.equal(todayInDhaka(new Date('2026-12-30T18:00:00Z')), '2026-12-31');
});

test('a due day is told in words', () => {
  const on = (day) => describeDue(day, '2026-12-31');
  assert.deepEqual(on('2026-12-29'), { label: 'Overdue 2 days', tone: 'late' });
  assert.deepEqual(on('2026-12-30'), { label: 'Overdue 1 day', tone: 'late' });
  assert.deepEqual(on('2026-12-31'), { label: 'Due today', tone: 'soon' });
  assert.deepEqual(on('2027-01-01'), { label: 'Due tomorrow', tone: 'soon' });
  assert.deepEqual(on('2027-01-14'), { label: 'Due 14 Jan 2027', tone: 'later' });
  assert.equal(formatDay('2027-01-01'), '1 Jan 2027');
});

test('a court date is read on a clock in Dhaka', () => {
  assert.deepEqual(dhakaParts('2027-01-13T18:15:00.000Z'), { date: '2027-01-14', time: '00:15' });
  assert.equal(formatMoment('2027-01-14T04:30:00.000Z'), '14 Jan 2027, 10:30 am');
  assert.equal(formatMoment('2027-01-13T18:15:00.000Z'), '14 Jan 2027, 12:15 am');
  assert.equal(formatLongDay('2027-01-14'), 'Thursday 14 January 2027');
  assert.deepEqual(['2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-17', '2020-01-14'].map((day) => describeDay(day, '2027-01-14')), ['2 days ago', 'Yesterday', 'Today', 'Tomorrow', 'In 3 days', '']);
});
