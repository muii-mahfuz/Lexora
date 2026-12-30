import assert from 'node:assert/strict';
import { test } from 'node:test';

import { firmSections, isCurrentSection, phoneSections } from '../lib/navigation.ts';
import { safeNext } from '../lib/safe-next.ts';
import { formatRelative, initials, sentence } from '../lib/format.ts';

const labels = (permissions) => firmSections('firm', permissions).map((section) => section.label);

test('menu shows only sections the returned permissions allow', () => {
  assert.deepEqual(
    labels(['intake.register', 'matter.view', 'client.manage', 'invitation.manage']),
    ['Overview', 'Intake', 'Matters', 'Tasks', 'Calendar', 'Clients', 'People'],
  );
  assert.deepEqual(labels(['matter.view']), ['Overview', 'Matters', 'Tasks', 'Calendar']);
  assert.deepEqual(labels([]), ['Overview']);
});

test('a phone shows five places at most, and the fifth opens the rest', () => {
  const split = (permissions) => { const { shown, more } = phoneSections(firmSections('firm', permissions)); return [shown.map((item) => item.label), more.map((item) => item.label)]; };
  assert.deepEqual(split(['matter.view']), [['Overview', 'Matters', 'Tasks', 'Calendar'], []]);
  assert.deepEqual(split(['intake.register', 'matter.view', 'client.manage', 'invitation.manage']), [['Overview', 'Intake', 'Matters', 'Tasks'], ['Calendar', 'Clients', 'People']]);
});

test('a section stays current on its detail pages only', () => {
  const [overview, intake] = firmSections('firm', ['intake.register']);
  assert.equal(isCurrentSection(intake, '/orgs/firm/intake/123'), true);
  assert.equal(isCurrentSection(intake, '/orgs/firm/intakes'), false);
  assert.equal(isCurrentSection(overview, '/orgs/firm/members'), false);
});

test('sign-in returns only to pages inside the app', () => {
  assert.equal(safeNext('/orgs/firm/matters?q=a'), '/orgs/firm/matters?q=a');
  assert.equal(safeNext('/invitations/accept?token=x'), '/invitations/accept?token=x');
  for (const bad of [null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/orgs/\\evil.test', '/login', 'orgs/firm']) {
    assert.equal(safeNext(bad), null);
  }
});

test('labels, initials and relative times read naturally', () => {
  const now = Date.parse('2026-12-26T12:00:00Z');
  assert.equal(sentence('managing_partner'), 'Managing partner');
  assert.equal(initials('Tariq Partner'), 'TP');
  assert.equal(initials('করিম রহমান'), 'কর');
  assert.equal(formatRelative('2026-12-26T11:59:50Z', now), 'just now');
  assert.equal(formatRelative('2026-12-25T12:00:00Z', now), 'yesterday');
  assert.equal(formatRelative('2026-12-26T09:00:00Z', now), '3 hours ago');
});
