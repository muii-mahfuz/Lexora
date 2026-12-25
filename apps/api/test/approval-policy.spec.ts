import { Actor } from '../src/access/access-policy';
import {
  ApprovalRequest, canDecide, invitationDecision, canUseOperatorFallback,
} from '../src/approvals/approval-policy';

const actor: Actor = {
  identityId: 'second', membershipId: 'partner', organizationId: 'a',
  role: 'managing_partner', state: 'active',
};
const request: ApprovalRequest = {
  organizationId: 'a', invitationId: 'invite', requesterId: 'admin', requesterIdentityId: 'first',
  proposedRole: 'organization_admin', emailNormalized: 'new@example.org', decidedAt: null,
};
const invitation = {
  id: 'invite', proposedRole: request.proposedRole, emailNormalized: request.emailNormalized,
  inviterId: 'admin', status: 'awaiting_approval', organizationId: 'a',
};

describe('Second-person authorization for approval or rejection', () => {
  it('never dispatches rejected requests or reuses a decision', () => {
    expect(invitationDecision(actor, request, invitation, 'approve')).toBe('dispatch');
    expect(invitationDecision(actor, request, invitation, 'reject')).toBe('rejected');
    expect(invitationDecision(actor, request, { ...invitation, status: 'rejected' }, 'approve'))
      .toBeNull();
    expect(invitationDecision({ ...actor, identityId: ' FIRST ' }, request, invitation, 'reject'))
      .toBeNull();
  });

  it('permits a different eligible person', () => {
    expect(canDecide(actor, request, invitation)).toBe(true);
    expect(canDecide({ ...actor, role: 'organization_admin' }, request, invitation)).toBe(true);
  });

  it.each([
    { identityId: 'first' }, { membershipId: 'admin' }, { state: 'suspended' },
    { organizationId: 'b' }, { role: 'lawyer' as const },
  ])('blocks ineligible actors %#', (change) => {
    expect(canDecide({ ...actor, ...change }, request, invitation)).toBe(false);
  });

  it.each([
    { invitationId: 'other' }, { emailNormalized: 'changed@example.org' },
    { proposedRole: 'managing_partner' as const }, { decidedAt: new Date() },
  ])('blocks changed or decided requests %#', (change) => {
    expect(canDecide(actor, { ...request, ...change }, invitation)).toBe(false);
  });
});

describe('Operator fallback', () => {
  it('requires no eligible alternative and an independent operator', () => {
    expect(canUseOperatorFallback('operator', request, invitation, 0)).toBe(true);
    expect(canUseOperatorFallback('operator', request, invitation, 1)).toBe(false);
    expect(canUseOperatorFallback('first', request, invitation, 0)).toBe(false);
    expect(canUseOperatorFallback(' FIRST ', request, invitation, 0)).toBe(false);
    expect(canUseOperatorFallback('', request, invitation, 0)).toBe(false);
    expect(canUseOperatorFallback('operator', { ...request, decidedAt: new Date() },
      invitation, 0)).toBe(false);
  });
});
