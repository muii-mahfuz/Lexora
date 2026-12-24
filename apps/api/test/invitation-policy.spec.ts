import { Actor } from '../src/access/access-policy';
import {
  Invitation,
  planStaffInvitation,
} from '../src/invitations/invitation-policy';

const actor: Actor = {
  identityId: 'user', organizationId: 'a', membershipId: 'admin',
  role: 'organization_admin', state: 'active',
};
const email = 'new@example.org';
const prior: Invitation = {
  organizationId: 'a', emailNormalized: email, proposedRole: 'lawyer',
  status: 'sent', inviterId: 'admin',
};

describe('Staff invitations', () => {
  it('blocks malformed email, client roles and pending duplicates', () => {
    expect(planStaffInvitation(actor, 'a', 'invalid', 'lawyer', true, [])).toBe('deny');
    expect(planStaffInvitation(actor, 'a', email, 'client', true, [])).toBe('deny');
    expect(planStaffInvitation(actor, 'a', email, 'lawyer', true,
      [{ ...prior, status: 'awaiting_approval' }])).toBe('deny');
  });

  it('requires both invitation and assignment authority in this firm', () => {
    expect(planStaffInvitation(actor, 'a', email, 'lawyer', true, [])).toBe('sent');
    expect(planStaffInvitation(actor, 'b', email, 'lawyer', true, [])).toBe('deny');
    expect(planStaffInvitation(actor, 'a', email, 'lawyer', false, [])).toBe('deny');
    expect(planStaffInvitation({ ...actor, role: 'intake_officer' },
      'a', email, 'lawyer', true, [])).toBe('deny');
  });

  it.each(['organization_admin', 'managing_partner'] as const)(
    'holds %s before delivery', (role) => {
      expect(planStaffInvitation(actor, 'a', email, role, true, [])).toBe('awaiting_approval');
    },
  );

  it('checks normalized duplicates only in this firm', () => {
    expect(planStaffInvitation(actor, 'a', ' NEW@example.org ', 'lawyer', true, [prior]))
      .toBe('deny');
    expect(planStaffInvitation(actor, 'a', email, 'lawyer', true,
      [{ ...prior, organizationId: 'b' }])).toBe('sent');
  });
});
