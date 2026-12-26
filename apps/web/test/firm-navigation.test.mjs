import assert from 'node:assert/strict';
import { test } from 'node:test';

import { firmNavigation, isCurrentItem } from '../features/shell/firm-navigation.ts';

const labels = (permissions) => firmNavigation('firm', permissions).map((item) => item.label);

test('menu shows only sections the returned permissions allow', () => {
  assert.deepEqual(
    labels(['dashboard.view', 'intake.register', 'matter.view', 'client.manage', 'invitation.manage']),
    ['Overview', 'Intake', 'Matters', 'Clients', 'People and access'],
  );
  assert.deepEqual(labels(['dashboard.view', 'matter.view']), ['Overview', 'Matters']);
  assert.deepEqual(labels([]), ['Overview']);
});

test('Overview avoids the dashboard when it would be denied', () => {
  assert.equal(firmNavigation('firm', [])[0].href, '/orgs/firm');
  assert.equal(firmNavigation('firm', ['dashboard.view'])[0].href, '/orgs/firm/dashboard');
});

test('a section stays current on its detail pages only', () => {
  const [overview, intake] = firmNavigation('firm', ['intake.register']);
  assert.equal(isCurrentItem(intake, '/orgs/firm/intake/123', 'firm'), true);
  assert.equal(isCurrentItem(intake, '/orgs/firm/intakes', 'firm'), false);
  assert.equal(isCurrentItem(overview, '/orgs/firm/members', 'firm'), false);
});
