import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const INVITATION_LIFETIME_MS = 72 * 60 * 60 * 1000;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// Only the delivery step receives the raw credential.
export function generateInvitationToken(): string {
  return randomBytes(32).toString('base64url');
}

interface InvitationLink {
  status: string;
  emailNormalized: string;
  tokenHash: string | null;
  expiresAt: Date | null;
}

// Repeat inside the atomic acceptance operation before consuming the link.
export function matchesInvitation(
  link: InvitationLink,
  token: string,
  verifiedEmail: string,
  now: Date,
): boolean {
  if (link.status !== 'sent' || !link.expiresAt || !(now < link.expiresAt) ||
      !link.emailNormalized || link.emailNormalized !== normalizeEmail(verifiedEmail) ||
      !link.tokenHash || !/^[a-f0-9]{64}$/.test(link.tokenHash) ||
      !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return false;
  }
  return timingSafeEqual(
    Buffer.from(hashInvitationToken(token), 'hex'),
    Buffer.from(link.tokenHash, 'hex'),
  );
}

