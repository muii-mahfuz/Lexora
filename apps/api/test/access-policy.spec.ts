import { Actor, checkAccess, MatterAccess } from '../src/access/access-policy';

const actor: Actor = {
  organizationId: 'a', identityId: 'user', membershipId: 'm', state: 'active', role: 'lawyer',
};
const scope: MatterAccess = {
  organizationId: 'a', membershipId: 'm', matterId: 'case',
  assigned: true, responsible: false, granted: false,
};

describe('Access policy', () => {
  it('denies mismatched scope and immediately respects firm suspension', () => {
    expect(checkAccess('user', actor, 'a', 'expense.submit', undefined, scope)).toBe(403);
    expect(checkAccess('user', actor, 'a', 'expense.submit')).toBe('allow');
    expect(checkAccess('user', { ...actor, state: 'suspended' }, 'a', 'expense.submit')).toBe(403);
    expect(checkAccess('user', actor, 'b', 'expense.submit')).toBe(403);
  });

  it('requires a session before checking the firm', () => {
    expect(checkAccess(null, null, 'a', 'matter.work')).toBe(401);
    expect(checkAccess('user', null, 'a', 'matter.work')).toBe(403);
  });

  it.each([
    { identityId: 'different' }, { state: 'suspended' }, { organizationId: 'b' },
    { role: 'organization_admin' as const },
  ])('denies invalid membership or permission %#', (change) => {
    expect(checkAccess('user', { ...actor, ...change }, 'a', 'matter.work', 'case', scope))
      .toBe(403);
  });

  it.each([
    { membershipId: 'other' }, { matterId: 'other' }, { organizationId: 'b' }, { assigned: false },
  ])('denies unrelated Matter scope %#', (change) => {
    expect(checkAccess('user', actor, 'a', 'matter.work', 'case', { ...scope, ...change }))
      .toBe(403);
  });

  it('permits assignment, explicit access or partner visibility only with permission', () => {
    expect(checkAccess('user', actor, 'a', 'matter.work')).toBe(403);
    expect(checkAccess('user', actor, 'a', 'matter.work', 'case', scope)).toBe('allow');
    const unassigned = { ...scope, assigned: false };
    expect(checkAccess('user', actor, 'a', 'matter.work', 'case',
      { ...unassigned, granted: true })).toBe('allow');
    expect(checkAccess('user', { ...actor, role: 'managing_partner' },
      'a', 'matter.work', 'case', unassigned)).toBe('allow');
  });
});
