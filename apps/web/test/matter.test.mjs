import assert from 'node:assert/strict';
import { test } from 'node:test';

import { currentMatterTab, matterTabs } from '../lib/navigation.ts';
import { matterTeamChoices } from '../lib/matter-team.ts';

test('a Matter tab stays current on the pages below it, and Overview does not claim them', () => {
  const tabs = matterTabs('firm', 'm1', [{ label: 'Overview', path: '' }, { label: 'Tasks', path: '/tasks' }]);
  assert.equal(currentMatterTab(tabs, '/orgs/firm/matters/m1')?.label, 'Overview');
  assert.equal(currentMatterTab(tabs, '/orgs/firm/matters/m1/tasks')?.label, 'Tasks');
  assert.equal(currentMatterTab(tabs, '/orgs/firm/matters/m1/tasks/9')?.label, 'Tasks');
  assert.equal(currentMatterTab(tabs, '/orgs/firm/matters/m2'), undefined);
});

test('only active lawyers and managing partners can lead or join a Matter', () => {
  const member = (id, role, state = 'active', fullName = id) => ({ id, role, state, email: `${id}@firm.test`, identity: fullName ? { fullName } : null });
  assert.deepEqual(
    matterTeamChoices([
      member('Partner', 'managing_partner'), member('Lawyer', 'lawyer'), member('Admin', 'organization_admin'),
      member('Officer', 'intake_officer'), member('Away', 'lawyer', 'suspended'), member('Invited', 'managing_partner', 'invited', null),
    ]).map((person) => person.label),
    ['Lawyer', 'Partner (Managing Partner)'],
  );
  assert.deepEqual(matterTeamChoices(undefined), []);
});
