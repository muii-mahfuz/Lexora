import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isProfileReady } from '../features/invitations/acceptance-readiness.ts';

test('profile requires both full name and phone', () => {
  assert.equal(isProfileReady(' ', '123', false, false), false);
  assert.equal(isProfileReady('Test Person', ' ', false, false), false);
  assert.equal(isProfileReady('Test Person', '123', false, false), true);
});

test('a changed role requires explicit acknowledgement when requested', () => {
  assert.equal(isProfileReady('Test Person', '123', true, false), false);
  assert.equal(isProfileReady('Test Person', '123', true, true), true);
});
