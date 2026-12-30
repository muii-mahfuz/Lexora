import assert from 'node:assert/strict';
import { test } from 'node:test';

import { waitingFor } from '../lib/waiting.ts';

const request = (id, state, createdAt, more = {}) => ({ id, applicantName: id, state, conflictResult: null, checkedAt: null, createdAt, updatedAt: createdAt, ...more });
const intakes = [
  request('new', 'submitted', '2026-12-03T00:00:00Z'),
  request('late', 'awaiting_approval', '2026-12-01T00:00:00Z', { checkedAt: '2026-12-05T00:00:00Z', conflictResult: 'potential_conflict' }),
  request('early', 'awaiting_approval', '2026-12-02T00:00:00Z', { checkedAt: '2026-12-04T00:00:00Z', conflictResult: 'clear' }),
  request('done', 'accepted', '2026-12-01T00:00:00Z'),
];
const invitations = [
  { id: 'expired', email: 'e@x.test', role: 'lawyer', status: 'expired', approval: null },
  { id: 'mine', email: 'm@x.test', role: 'managing_partner', status: 'awaiting_approval', approval: { requesterId: 'me' } },
  { id: 'theirs', email: 't@x.test', role: 'managing_partner', status: 'awaiting_approval', approval: { requesterId: 'other' } },
];
const ids = (permissions, me = 'me') => waitingFor({ intakes, invitations, membershipId: me, can: (item) => permissions.includes(item) }).map((item) => item.id);

test('a partner sees decisions by longest wait, then approvals, then expired invitations', () => {
  assert.deepEqual(ids(['intake.decide', 'role.approve_privileged']), ['early', 'late', 'theirs', 'expired']);
});

test('an intake officer sees checks, never decisions', () => {
  assert.deepEqual(waitingFor({ intakes, membershipId: 'me', can: () => false }).map((item) => item.id), ['new']);
});

test('nobody is asked to approve their own request', () => {
  assert.equal(ids(['role.approve_privileged']).includes('mine'), false);
});

test('a potential conflict is marked', () => {
  const [early, late] = waitingFor({ intakes, membershipId: 'me', can: () => true });
  assert.equal(early.alert, false);
  assert.equal(late.alert, true);
});

const now = new Date('2027-01-14T06:00:00Z'); // Noon in Dhaka.
const matter = { id: 'm', number: 'LEX-MAT-2027-001', title: 'A Matter' };
const work = (tasks, dates) => waitingFor({ tasks, dates, now, membershipId: 'me', can: () => false });

test('my own tasks wait from the day they are due, and a late one is marked', () => {
  const task = (id, dueOn, who = 'me') => ({ id, title: id, dueOn, assignee: { id: who, name: who }, matter });
  const items = work([task('late', '2027-01-12'), task('today', '2027-01-14'), task('tomorrow', '2027-01-15'), task('theirs', '2027-01-12', 'other')], []);
  assert.deepEqual(items.map(({ id, alert, detail }) => [id, alert, detail]), [['late', true, 'Overdue 2 days, A Matter'], ['today', false, 'Due today, A Matter']]);
  assert.equal(items[0].path, '/matters/m/tasks?task=late');
});

test('a date of mine that has passed asks how it went, until someone says', () => {
  const date = (id, startsAt, status = 'scheduled', who = 'me') => ({ id, title: id, startsAt, status, responsible: [{ id: who, name: who }], matter });
  const items = work([], [date('passed', '2027-01-14T04:30:00Z'), date('later', '2027-01-14T08:00:00Z'), date('said', '2027-01-13T04:30:00Z', 'completed'), date('theirs', '2027-01-13T04:30:00Z', 'scheduled', 'other')]);
  assert.deepEqual(items.map(({ id, section, action }) => [id, section, action]), [['passed', 'calendar', 'Say how it went']]);
});
