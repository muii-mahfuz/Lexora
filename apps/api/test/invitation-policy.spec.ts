import { Actor } from '../src/access/access-policy';
import {
  canRevoke,
  canTransferInvitation,
  Invitation,
  pendingRoleChange,
  planStaffInvitation,
  visibleInvitations,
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

describe('Invitation management', () => {
  it('filters by organization and removes internal fields', () => {
    const secretRow = { ...prior, tokenHash: 'hidden' };
    expect(visibleInvitations(actor, [secretRow, { ...prior, organizationId: 'b' }]))
      .toEqual([prior]);
    expect(visibleInvitations({ ...actor, state: 'suspended' }, [prior])).toEqual([]);
  });

  it('restricts transfers to eligible owners in the same firm', () => {
    const owner = { ...actor, membershipId: 'second', identityId: 'other' };
    expect(canTransferInvitation(actor, prior, owner)).toBe(true);
    expect(canTransferInvitation(actor, prior, { ...owner, organizationId: 'b' })).toBe(false);
    expect(canTransferInvitation(actor, prior, { ...owner, role: 'lawyer' })).toBe(false);
  });

  it('voids prior authorization and keeps pending changes separate from active roles', () => {
    expect(pendingRoleChange(actor, prior, 'managing_partner', false)).toBe('reapprove');
    expect(pendingRoleChange(actor, prior, 'intake_officer', false)).toBe('replace');
    const accepted = { ...prior, status: 'accepted' };
    expect(pendingRoleChange(actor, accepted, 'managing_partner', true))
      .toBe('reapprove_and_acknowledge');
    expect(pendingRoleChange(actor, { ...accepted, organizationId: 'b' }, 'lawyer', true))
      .toBe('deny');
    expect(pendingRoleChange(actor, accepted, 'lawyer', true)).toBe('deny');
    expect(pendingRoleChange(actor, accepted, 'finance_officer', true)).toBe('acknowledge');
    expect(pendingRoleChange(actor, accepted, 'finance_officer', false)).toBe('deny');
  });
});

describe('Revocation', () => {
  it('allows the original inviter or an authorized manager before acceptance', () => {
    const inviter = { ...actor, role: 'lawyer' as const };
    expect(canRevoke(inviter, prior)).toBe(true);
    expect(canRevoke({ ...inviter, membershipId: 'unrelated' }, prior)).toBe(false);
    expect(canRevoke({ ...actor, membershipId: 'another' }, prior)).toBe(true);
    expect(canRevoke({ ...actor, role: 'managing_partner', membershipId: 'mp' }, prior))
      .toBe(true);
    expect(canRevoke({ ...actor, organizationId: 'b' }, prior)).toBe(false);
    expect(canRevoke({ ...actor, state: 'suspended' }, prior)).toBe(false);
    expect(canRevoke(actor, { ...prior, status: 'accepted' })).toBe(false);
  });
});
