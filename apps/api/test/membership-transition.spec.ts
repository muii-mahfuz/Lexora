import { Actor, checkAccess } from '../src/access/access-policy';
import { nextMembershipState } from '../src/members/membership-transition';

describe('Member suspension and reactivation', () => {
  const actor: Actor = {
    organizationId: 'a', identityId: 'manager', membershipId: 'mp',
    role: 'managing_partner', state: 'active',
  };
  const target: Actor = {
    ...actor, membershipId: 'staff', identityId: 'person', role: 'intake_officer',
  };

  it.each([0, 1, NaN, 1.5])('preserves the last Admin with count %s', (count) => {
    expect(nextMembershipState(actor, { ...target, role: 'organization_admin' },
      'suspend', count)).toBeNull();
  });

  it('permits suspension when an Active Admin remains', () => {
    expect(nextMembershipState(actor, { ...target, role: 'organization_admin' },
      'suspend', 2)).toBe('suspended');
  });

  it('cuts off this firm only and supports reactivation', () => {
    const other = { ...target, membershipId: 'second', organizationId: 'b' };
    const state = nextMembershipState(actor, target, 'suspend', 1);
    if (state !== 'suspended') {
      throw new Error('Expected suspension');
    }
    const suspended = { ...target, state };
    expect(checkAccess('person', suspended, 'a', 'intake.register')).toBe(403);
    expect(checkAccess('person', other, 'b', 'intake.register')).toBe('allow');
    expect(nextMembershipState(actor, suspended, 'reactivate', 1)).toBe('active');
    expect(nextMembershipState(actor, other, 'suspend', 1)).toBeNull();
    expect(nextMembershipState(actor, { ...other, state }, 'reactivate', 1)).toBeNull();
  });

  it('rejects unauthorized and invalid transitions', () => {
    expect(nextMembershipState(target, actor, 'suspend', 1)).toBeNull();
    expect(nextMembershipState(actor, target, 'reactivate', 1)).toBeNull();
    expect(nextMembershipState(actor, { ...target, state: 'deactivated' },
      'reactivate', 1)).toBeNull();
  });
});
