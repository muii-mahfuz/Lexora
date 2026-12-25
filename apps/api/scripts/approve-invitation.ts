import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { appendAudit } from '../src/common/audit/audit-writer';
import { generateInvitationToken, hashInvitationToken, INVITATION_LIFETIME_MS } from '../src/invitations/invitation-link';

const prisma = new PrismaClient();

async function main() {
  const invitationId = process.argv[2];
  const operatorIdentityId = process.env.LEXORA_OPERATOR_IDENTITY_ID;
  if (!invitationId || !operatorIdentityId) throw new Error('Usage: pnpm --filter @lexora/api invitation:approve-operator <invitation-id> with LEXORA_OPERATOR_IDENTITY_ID set.');
  const token = generateInvitationToken();
  const now = new Date();
  const approved = await prisma.$transaction(async (tx) => {
    const row = await tx.invitation.findFirst({
      where: { id: invitationId, status: 'awaiting_approval' },
      select: { id: true, organizationId: true, membershipId: true, emailNormalized: true, proposedRole: true, roleApprovals: { where: { decision: 'requested' }, orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, requesterId: true } } },
    });
    const request = row?.roleApprovals[0];
    const operator = await tx.identity.findUnique({ where: { id: operatorIdentityId }, select: { id: true } });
    if (!row || !request || !operator) throw new Error('Invitation request or operator identity was not found.');
    await tx.$queryRaw`SELECT id FROM organization WHERE id = ${row.organizationId}::uuid FOR UPDATE`;
    const requester = request.requesterId ? await tx.membership.findFirst({ where: { id: request.requesterId, organizationId: row.organizationId }, select: { identityId: true } }) : null;
    if (!requester?.identityId || requester.identityId === operatorIdentityId) throw new Error('Operator must be a different identity from the requester.');
    const eligible = await tx.membership.count({ where: { organizationId: row.organizationId, state: 'active', role: { in: ['organization_admin', 'managing_partner'] }, identityId: { not: requester.identityId } } });
    if (eligible > 0) throw new Error('Operator fallback is allowed only when no other eligible firm manager exists.');
    const expiry = new Date(now.getTime() + INVITATION_LIFETIME_MS);
    const decision = await tx.roleApproval.updateMany({ where: { id: request.id, invitationId: row.id, organizationId: row.organizationId, decision: 'requested', requesterId: { not: request.requesterId ?? '' } }, data: { decision: 'approved', byOperator: true, approverId: null, decidedAt: now, reason: 'Operator fallback: no eligible second approver.' } });
    if (decision.count !== 1) throw new Error('Approval request changed; refresh and retry.');
    const invitation = await tx.invitation.updateMany({ where: { id: row.id, organizationId: row.organizationId, status: 'awaiting_approval', proposedRole: row.proposedRole }, data: { status: 'sent', byOperator: true, tokenHash: hashInvitationToken(token), expiresAt: expiry } });
    if (invitation.count !== 1) throw new Error('Invitation changed during operator approval.');
    await appendAudit(tx, { organizationId: row.organizationId, actorId: operator.id, action: 'invitation.approved', targetType: 'invitation', targetId: row.id, requestId: randomUUID() });
    return { email: row.emailNormalized, organizationId: row.organizationId, role: row.proposedRole, expiresAt: expiry };
  });
  const webOrigin = process.env.LEXORA_WEB_ORIGIN ?? 'https://localhost:3000';
  console.log(`Approved ${approved.role} invitation for ${approved.email}. Deliver this one-time link before ${approved.expiresAt.toISOString()}: ${webOrigin}/invitations/accept?token=${encodeURIComponent(token)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Operator approval failed.');
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
