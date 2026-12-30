import assert from 'node:assert/strict';
import { test } from 'node:test';

import { describeDue, formatDay, todayInDhaka } from '../lib/due.ts';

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
