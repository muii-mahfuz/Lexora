import type { Prisma } from '@prisma/client';

import { appendAudit } from '../common/audit/audit-writer';
import {
  generateInvitationToken,
  hashInvitationToken,
  INVITATION_LIFETIME_MS,
  normalizeEmail,
} from '../invitations/invitation-link';

export interface CreateFirmInput {
  name: string;
  adminEmail: string;
  currency?: string;
  operatorIdentityId?: string;
  requestId: string;
}

export interface CreateFirmResult {
  organizationId: string;
  invitationId: string;
  name: string;
  adminEmail: string;
  token: string;
  expiresAt: Date;
  /** True when the firm already existed and only its first Admin link was replaced. */
  reissued: boolean;
}

/**
 * Operator setup (A4): creates the Organization and invites its first Admin.
 * No one in the firm can approve yet, so the operator approval is recorded (A7).
 * Access starts only when the invitee accepts. Call inside one transaction.
 */
export async function createFirm(
  tx: Prisma.TransactionClient,
  input: CreateFirmInput,
  now = new Date(),
): Promise<CreateFirmResult> {
  const name = input.name.normalize('NFC').trim().replace(/\s+/gu, ' ');
  const adminEmail = normalizeEmail(input.adminEmail);
  const currency = (input.currency ?? 'BDT').trim().toUpperCase();
  if (name.length < 2 || name.length > 160) throw new Error('Firm name must be 2 to 160 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(adminEmail)) throw new Error('Enter a valid Admin email.');
  if (!/^[A-Z]{3}$/u.test(currency)) throw new Error('Currency must be a three-letter code such as BDT.');

  let actorId: string | null = null;
  if (input.operatorIdentityId) {
    const operator = await tx.identity.findUnique({
      where: { id: input.operatorIdentityId },
      select: { id: true, email: true },
    });
    if (!operator) throw new Error('Operator identity was not found.');
    if (operator.email === adminEmail) throw new Error('The operator cannot approve their own Admin role.');
    actorId = operator.id;
  }

  // Serialize setup of the same firm so a repeated command cannot create it twice.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`firm:${name.toLowerCase()}`}))`;

  const token = generateInvitationToken();
  const expiresAt = new Date(now.getTime() + INVITATION_LIFETIME_MS);
  const audit = (organizationId: string, action: Parameters<typeof appendAudit>[1]['action'], targetType: string, targetId: string) =>
    appendAudit(tx, { organizationId, actorId, action, targetType, targetId, requestId: input.requestId, at: now });

  const existing = await tx.organization.findFirst({
    where: { name: { equals: name, mode: 'insensitive' } },
    select: { id: true, name: true },
  });
  if (existing) {
    // Nobody inside a new firm can resend, so the operator may replace an unused first link.
    const joined = await tx.membership.count({ where: { organizationId: existing.id, activatedAt: { not: null } } });
    const pending = await tx.invitation.findFirst({
      where: {
        organizationId: existing.id,
        emailNormalized: adminEmail,
        proposedRole: 'organization_admin',
        status: { in: ['sent', 'expired'] },
        byOperator: true,
        inviterId: null,
      },
      select: { id: true },
    });
    if (joined > 0 || !pending) throw new Error(`A firm named "${existing.name}" already exists.`);
    const changed = await tx.invitation.updateMany({
      where: { id: pending.id, organizationId: existing.id, status: { in: ['sent', 'expired'] } },
      data: { status: 'sent', tokenHash: hashInvitationToken(token), expiresAt },
    });
    if (changed.count !== 1) throw new Error('The invitation changed; run the command again.');
    await audit(existing.id, 'invitation.resent', 'invitation', pending.id);
    return { organizationId: existing.id, invitationId: pending.id, name: existing.name, adminEmail, token, expiresAt, reissued: true };
  }

  const organization = await tx.organization.create({ data: { name, currency }, select: { id: true } });
  const membership = await tx.membership.create({
    data: { organizationId: organization.id, emailNormalized: adminEmail, role: 'organization_admin', state: 'invited' },
    select: { id: true },
  });
  const invitation = await tx.invitation.create({
    data: {
      organizationId: organization.id,
      membershipId: membership.id,
      emailNormalized: adminEmail,
      proposedRole: 'organization_admin',
      status: 'sent',
      byOperator: true,
      tokenHash: hashInvitationToken(token),
      expiresAt,
    },
    select: { id: true },
  });
  await tx.roleApproval.create({
    data: {
      organizationId: organization.id,
      membershipId: membership.id,
      invitationId: invitation.id,
      role: 'organization_admin',
      decision: 'approved',
      byOperator: true,
      decidedAt: now,
      reason: 'Operator setup: first Organization Admin.',
    },
  });
  await audit(organization.id, 'organization.created', 'organization', organization.id);
  await audit(organization.id, 'invitation.created', 'invitation', invitation.id);
  await audit(organization.id, 'invitation.approved', 'invitation', invitation.id);
  return { organizationId: organization.id, invitationId: invitation.id, name, adminEmail, token, expiresAt, reissued: false };
}
