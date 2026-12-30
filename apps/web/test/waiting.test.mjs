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
  assert.equal(early.conflict, false);
  assert.equal(late.conflict, true);
});
