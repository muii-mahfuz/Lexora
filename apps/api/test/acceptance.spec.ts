import { activationRole, identityForAcceptance } from '../src/invitations/acceptance';
import { generateInvitationToken, hashInvitationToken } from '../src/invitations/invitation-link';

describe('Invitation acceptance', () => {
  it('reuses the matching global identity and refuses account switching', () => {
    const identity = { id: 'existing', email: 'member@example.org' };
    expect(identityForAcceptance(identity.email, null, null)).toBe('register');
    expect(identityForAcceptance(' MEMBER@example.org ', identity, identity.id)).toBe('reuse');
    expect(identityForAcceptance(identity.email, identity, 'other')).toBeNull();
    expect(identityForAcceptance('other@example.org', identity, null)).toBeNull();
    expect(identityForAcceptance(identity.email, null, 'other')).toBeNull();
  });

  const token = generateInvitationToken();
  const now = new Date(0);
  const invitation = {
    status: 'sent', organizationId: 'a', inviterId: 'admin',
    tokenHash: hashInvitationToken(token), expiresAt: new Date(1),
    emailNormalized: 'member@example.org', proposedRole: 'managing_partner' as const,
    roleAckRequired: true,
  };
  const profile = {
    verifiedEmail: invitation.emailNormalized, fullName: 'Test Member', phone: '123',
    roleAcknowledged: true, approvalCurrent: true,
  };

  it('uses only the latest authorized role', () => {
    expect(activationRole(invitation, token, profile, now)).toBe('managing_partner');
    expect(activationRole({ ...invitation, proposedRole: 'lawyer', roleAckRequired: false },
      token, { ...profile, approvalCurrent: false, roleAcknowledged: false }, now)).toBe('lawyer');
  });

  it.each([
    { verifiedEmail: null }, { verifiedEmail: 'wrong@example.org' },
    { fullName: ' ' }, { phone: ' ' }, { roleAcknowledged: false }, { approvalCurrent: false },
  ])('rejects missing or mismatched facts %#', (change) => {
    expect(activationRole(invitation, token, { ...profile, ...change }, now)).toBeNull();
  });

  it('rejects expired or consumed links', () => {
    expect(activationRole(invitation, token, profile, new Date(1))).toBeNull();
    expect(activationRole({ ...invitation, status: 'accepted' }, token, profile, now)).toBeNull();
  });
});
