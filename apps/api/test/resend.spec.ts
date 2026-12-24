import { Actor } from '../src/access/access-policy';
import { Invitation } from '../src/invitations/invitation-policy';
import { replacementExpiry } from '../src/invitations/resend';
import {
  generateInvitationToken, hashInvitationToken, matchesInvitation,
} from '../src/invitations/invitation-link';

const actor: Actor = {
  organizationId: 'a', membershipId: 'admin', identityId: 'user',
  state: 'active', role: 'organization_admin',
};
const row: Invitation = {
  organizationId: 'a', emailNormalized: 'member@example.org', status: 'expired',
  proposedRole: 'lawyer', inviterId: 'admin',
};

describe('Resend', () => {
  const now = new Date(123456);
  it.each(['sent', 'expired'])('allows a fresh 72 hours for %s', (status) => {
    const original = generateInvitationToken();
    const previous = {
      ...row, status: 'sent', tokenHash: hashInvitationToken(original),
      expiresAt: new Date(now.getTime() + 1),
    };
    expect(matchesInvitation(previous, original, row.emailNormalized, now)).toBe(true);
    const expiresAt = replacementExpiry(actor, { ...row, status }, false, now);
    expect(expiresAt).toEqual(new Date(now.getTime() + 72 * 3600000));
    const fresh = generateInvitationToken();
    const replaced = { ...row, status: 'sent', expiresAt, tokenHash: hashInvitationToken(fresh) };
    expect(matchesInvitation(replaced, fresh, row.emailNormalized, now)).toBe(true);
    expect(matchesInvitation(replaced, original, row.emailNormalized, now)).toBe(false);
    expect(matchesInvitation(replaced, generateInvitationToken(), row.emailNormalized, now))
      .toBe(false);
  });

  it.each(['accepted', 'revoked', 'awaiting_approval', 'replaced', 'rejected'])(
    'denies %s', (status) => {
      expect(replacementExpiry(actor, { ...row, status }, true, now)).toBeNull();
    },
  );

  it('rejects unrelated firms and missing approvals', () => {
    expect(replacementExpiry(actor, { ...row, organizationId: 'b' }, true, now)).toBeNull();
    expect(replacementExpiry(actor, { ...row, proposedRole: 'managing_partner' }, false, now))
      .toBeNull();
  });
});
