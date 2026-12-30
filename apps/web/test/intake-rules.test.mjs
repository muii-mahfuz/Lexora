import assert from 'node:assert/strict';
import test from 'node:test';

import { getUserErrorMessage } from '../lib/api-client.ts';

import {
  buildOrgApiPath,
  intakeStep,
  validateClientForm,
  validateConflictResultForm,
  validateIntakeForm,
} from '../lib/intake-rules.ts';

test('buildOrgApiPath scopes paths to /api/v1/orgs/{orgId} and encodes ids', () => {
  assert.equal(
    buildOrgApiPath('firm-1', '/clients'),
    '/api/v1/orgs/firm-1/clients',
  );
  assert.equal(
    buildOrgApiPath('a/b', 'intake-requests'),
    '/api/v1/orgs/a%2Fb/intake-requests',
  );
});

test('validateClientForm requires a valid name and optional email format', () => {
  assert.deepEqual(
    validateClientForm({
      type: 'company',
      name: 'Rahman & Co.',
      email: 'contact@rahman.test',
      phone: '',
      address: '',
    }),
    {},
  );

  const errors = validateClientForm({
    type: 'person',
    name: 'A',
    email: 'invalid-email',
    phone: '',
    address: '',
  });
  assert.ok(errors.name);
  assert.ok(errors.email);
});

test('validateIntakeForm requires client, applicant, summary, and at least one party', () => {
  const errors = validateIntakeForm({
    clientId: '',
    applicantName: 'A',
    applicantEmail: 'bad',
    applicantPhone: '',
    summary: 'Hi',
    parties: [{ name: '', kind: 'client' }],
  });
  assert.ok(errors.clientId);
  assert.ok(errors.applicantName);
  assert.ok(errors.applicantEmail);
  assert.ok(errors.summary);
  assert.ok(errors.parties);

  assert.deepEqual(
    validateIntakeForm({
      clientId: '12000000-0000-4000-8000-000000000001',
      applicantName: 'Bengal Textiles Ltd.',
      applicantEmail: 'legal@bengal.test',
      applicantPhone: '',
      summary: 'Commercial supply contract review',
      parties: [{ name: 'Rahman & Co.', kind: 'opposing' }],
    }),
    {},
  );
});

test('validateConflictResultForm requires outcome and notes', () => {
  assert.ok(
    validateConflictResultForm({ result: 'potential_conflict', notes: ' ' }).notes,
  );
  assert.deepEqual(
    validateConflictResultForm({
      result: 'clear',
      notes: 'Checked same-firm clients and parties; no matches.',
    }),
    {},
  );
});

test('nothing is preselected for a conflict result', () => {
  assert.ok(validateConflictResultForm({ result: null, notes: 'Checked.' }).result);
});

test('intake steps follow registered, checked, decided, opened', () => {
  assert.equal(intakeStep('submitted'), 1);
  assert.equal(intakeStep('conflict_check'), 1);
  assert.equal(intakeStep('awaiting_approval'), 2);
  assert.equal(intakeStep('rejected'), 2);
  assert.equal(intakeStep('accepted'), 4);
  assert.equal(intakeStep('withdrawn'), 1);
  assert.equal(intakeStep('withdrawn', true), 2);
});

test('error messages handle 401 and 403', () => {
  assert.match(getUserErrorMessage(401), /sign in/i);
  assert.match(getUserErrorMessage(403), /permission/i);
});
