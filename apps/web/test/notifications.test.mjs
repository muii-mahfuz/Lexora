import assert from 'node:assert/strict';
import { test } from 'node:test';

import { describeNotification, unreadLabel } from '../lib/notifications.ts';

const news = (type, target) => ({ id: 'n', type, read: false, createdAt: '', matter: { id: 'm', number: 'LEX', title: 'Lease' }, target: { id: 't', title: null, by: null, event: null, ...target } });
const event = (status) => ({ title: 'First hearing', event: { kind: 'hearing', status, startsAt: '2027-01-14T04:30:00Z' } });

test('a notification says what happened and leads to it', () => {
  assert.deepEqual(describeNotification(news('task_assigned', { title: 'Draft the reply' })), { title: 'Task for you: Draft the reply', detail: null, path: '/matters/m/tasks?task=t' });
  assert.deepEqual(describeNotification(news('event_assigned', event('scheduled'))), { title: 'Hearing for you: First hearing', detail: '14 Jan 2027, 10:30 am', path: '/matters/m/court-dates?date=t' });
  assert.equal(describeNotification(news('event_changed', event('scheduled'))).title, 'Hearing changed: First hearing');
  assert.equal(describeNotification(news('event_changed', event('cancelled'))).title, 'Hearing cancelled: First hearing');
  assert.deepEqual(describeNotification(news('mentioned', { by: 'Sadia Rahman', title: 'Draft the reply' })), { title: 'Sadia Rahman mentioned you in a note', detail: 'On the task “Draft the reply”', path: '/matters/m/notes?note=t' });
  assert.equal(describeNotification(news('matter_assigned', {})).path, '/matters/m');
});

test('the unread count is said in words', () => {
  assert.deepEqual([0, 1, 3].map(unreadLabel), ['No unread notifications', '1 unread notification', '3 unread notifications']);
});
