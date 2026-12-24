import {
  generateInvitationToken, hashInvitationToken, INVITATION_LIFETIME_MS, matchesInvitation,
} from '../src/invitations/invitation-link';

describe('Invitation credential', () => {
  const token = generateInvitationToken();
  const email = 'member@example.org';
  const link = {
    emailNormalized: email, status: 'sent', tokenHash: hashInvitationToken(token),
    expiresAt: new Date(72 * 3600000),
  };

  it('requires a matching credential and verified email before expiry', () => {
    expect(matchesInvitation(link, token, ' MEMBER@example.org ', new Date(0))).toBe(true);
    expect(matchesInvitation(link, token, 'other@example.org', new Date(0))).toBe(false);
    expect(matchesInvitation(link, generateInvitationToken(), email, new Date(0))).toBe(false);
    expect(matchesInvitation(link, link.tokenHash, email, new Date(0))).toBe(false);
  });

  it('expires exactly at 72 hours', () => {
    expect(INVITATION_LIFETIME_MS).toBe(72 * 3600000);
    expect(matchesInvitation(link, token, email, new Date(INVITATION_LIFETIME_MS - 1))).toBe(true);
    expect(matchesInvitation(link, token, email, new Date(INVITATION_LIFETIME_MS))).toBe(false);
  });

  it('fails closed on absent, malformed or incomplete stored evidence', () => {
    for (const tokenHash of [null, '', 'invalid']) {
      expect(matchesInvitation({ ...link, tokenHash }, token, email, new Date(0))).toBe(false);
    }
    expect(matchesInvitation({ ...link, expiresAt: null }, token, email, new Date(0))).toBe(false);
    expect(matchesInvitation(link, '', email, new Date(0))).toBe(false);
  });

  it.each(['accepted', 'expired', 'rejected', 'revoked', 'replaced', 'awaiting_approval'])(
    'rejects %s', (status) => {
      expect(matchesInvitation({ ...link, status }, token, email, new Date(0))).toBe(false);
    },
  );
});
