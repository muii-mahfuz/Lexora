import assert from 'node:assert/strict';
import { test } from 'node:test';

import { selectFirm } from '../features/auth/firm-selection.ts';

test('skip the chooser only for one Active firm', () => {
  assert.equal(selectFirm([]), null);
  assert.equal(selectFirm(['a']), 'a');
  assert.equal(selectFirm(['a', 'b']), null);
  assert.equal(selectFirm(['a', 'b'], 'b'), 'b');
});

test('reject stale or unrelated selections without falling through to another firm', () => {
  assert.equal(selectFirm(['b'], 'a'), null);
  assert.equal(selectFirm(['a', 'b'], 'foreign'), null);
  assert.equal(selectFirm([], 'a'), null);
});
