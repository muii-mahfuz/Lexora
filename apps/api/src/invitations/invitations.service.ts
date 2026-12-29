import { ConflictException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { Role } from '@lexora/shared';

import { checkAccess } from '../access/access-policy';
import type { Actor } from '../access/access-policy';
import { appendAudit } from '../common/audit/audit-writer';
import { PrismaService } from '../common/prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { isPasswordValid } from '../auth/password-policy';
import { generateInvitationToken, hashInvitationToken, INVITATION_LIFETIME_MS, matchesInvitation, normalizeEmail } from './invitation-link';
import { LocalInvitationDelivery } from './invitation-delivery';

export class InvitationFlowError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

const activeStates = ['awaiting_approval', 'sent'] as const;
const allRoles: readonly Role[] = ['organization_admin', 'managing_partner', 'lawyer', 'intake_officer', 'finance_officer', 'client'];
const validStaffRoles: readonly Role[] = ['organization_admin', 'managing_partner', 'lawyer', 'intake_officer', 'finance_officer'];

@Injectable()
export class InvitationsService {
  constructor(private readonly prisma: PrismaService, private readonly passwords: PasswordService, private readonly delivery: LocalInvitationDelivery) {}

  private authorize(actor: Actor | null, identityId: string | null, orgId: string, permission: 'invite.internal' | 'invitation.manage' | 'role.assign' | 'role.approve_privileged' | 'member.offboard', requestId: string): Actor {
    const result = checkAccess(identityId, actor, orgId, permission);
    if (result === 401) throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Authentication required.', requestId });
    if (result !== 'allow' || !actor) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'You do not have permission for this action.', requestId });
    return actor;
  }

  async create(orgId: string, actorValue: Actor | null, identityId: string | null, requestId: string, input: { email: string; role: Role }): Promise<unknown> {
    const actor = this.authorize(actorValue, identityId, orgId, 'invite.internal', requestId);
    const email = normalizeEmail(input.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || !validStaffRoles.includes(input.role)) {
      throw new InvitationFlowError('VALIDATION_ERROR', 'Enter a valid email and staff role.', 400);
    }
    const privileged = input.role === 'organization_admin' || input.role === 'managing_partner';
    const canAssign = actor.role === 'organization_admin' || (actor.role === 'managing_partner' && !privileged);
    if (!canAssign) throw new ForbiddenException({ code: 'ROLE_NOT_ASSIGNABLE', message: 'You cannot assign this role.', requestId });
    const token = privileged ? null : generateInvitationToken();
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organization WHERE id = ${orgId}::uuid FOR UPDATE`;
      const existing = await tx.membership.findUnique({ where: { organizationId_emailNormalized: { organizationId: orgId, emailNormalized: email } } });
      if (existing && existing.state !== 'deactivated') throw new ConflictException({ code: 'INVITATION_EXISTS', message: 'An account or invitation already exists for this email in the firm.', requestId });
      const active = await tx.invitation.findFirst({ where: { organizationId: orgId, emailNormalized: email, status: { in: [...activeStates] } } });
      if (active) throw new ConflictException({ code: 'INVITATION_EXISTS', message: 'An active invitation already exists for this email in the firm.', requestId });
      const membership = existing
        ? await tx.membership.update({ where: { id: existing.id }, data: { identityId: null, role: input.role, state: 'invited', activatedAt: null } })
        : await tx.membership.create({ data: { organizationId: orgId, emailNormalized: email, role: input.role, state: 'invited' } });
      const invitation = await tx.invitation.create({ data: {
        organizationId: orgId, membershipId: membership.id, emailNormalized: email, proposedRole: input.role,
        status: privileged ? 'awaiting_approval' : 'sent', inviterId: actor.membershipId, ownerId: actor.membershipId,
        tokenHash: token ? hashInvitationToken(token) : null, expiresAt: token ? new Date(now.getTime() + INVITATION_LIFETIME_MS) : null,
      } });
      if (privileged) await tx.roleApproval.create({ data: { organizationId: orgId, membershipId: membership.id, invitationId: invitation.id, role: input.role, requesterId: actor.membershipId, decision: 'requested' } });
      await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.created', targetType: 'invitation', targetId: invitation.id, requestId });
      return { invitation, token };
    });
    if (result.token) await this.send(orgId, email, result.token);
    return this.project(result.invitation);
  }

  async list(orgId: string, actorValue: Actor | null, identityId: string | null, requestId: string): Promise<unknown[]> {
    this.authorize(actorValue, identityId, orgId, 'invitation.manage', requestId);
    const rows = await this.prisma.invitation.findMany({
      where: { organizationId: orgId }, orderBy: { createdAt: 'desc' },
      select: { id: true, organizationId: true, emailNormalized: true, proposedRole: true, status: true, expiresAt: true, inviterId: true, ownerId: true, createdAt: true, membership: { select: { state: true, identity: { select: { fullName: true } } } }, roleApprovals: { orderBy: { createdAt: 'desc' }, take: 1, select: { decision: true, reason: true, requesterId: true, approverId: true } } },
    });
    const now = Date.now();
    for (const row of rows) {
      if (row.status !== 'sent' || !row.expiresAt || row.expiresAt.getTime() > now) continue;
      await this.prisma.$transaction(async (tx) => {
        const expired = await tx.invitation.updateMany({ where: { id: row.id, organizationId: orgId, status: 'sent', expiresAt: { lte: new Date(now) } }, data: { status: 'expired', tokenHash: null } });
        if (expired.count === 1) await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.expired', targetType: 'invitation', targetId: row.id, requestId });
      });
    }
    return rows.map((row) => ({ id: row.id, email: row.emailNormalized, role: row.proposedRole, status: row.status === 'sent' && row.expiresAt && row.expiresAt.getTime() <= now ? 'expired' : row.status, expiresAt: row.expiresAt, inviterId: row.inviterId, ownerId: row.ownerId, memberState: row.membership.state, memberName: row.membership.identity?.fullName ?? null, approval: row.roleApprovals[0] ?? null }));
  }

  async preview(token: string, identityId: string | null, requestId: string): Promise<unknown> {
    const row = await this.prisma.invitation.findUnique({
      where: { tokenHash: hashInvitationToken(token) },
      select: { id: true, organizationId: true, emailNormalized: true, proposedRole: true, status: true, tokenHash: true, expiresAt: true, organization: { select: { name: true } } },
    });
    if (!row || !matchesInvitation(row, token, row.emailNormalized, new Date())) {
      throw new NotFoundException({ code: 'INVITATION_INVALID', message: 'This invitation link is invalid or expired.', requestId });
    }
    const identity = await this.prisma.identity.findUnique({ where: { email: row.emailNormalized }, select: { id: true } });
    return {
      organizationName: row.organization.name,
      email: row.emailNormalized,
      role: row.proposedRole,
      expiresAt: row.expiresAt,
      signInRequired: !!identity && identity.id !== identityId,
      passwordRequired: !identity,
    };
  }

  private async send(orgId: string, email: string, token: string): Promise<void> {
    const organization = await this.prisma.organization.findUniqueOrThrow({ where: { id: orgId }, select: { name: true } });
    await this.delivery.deliver(email, organization.name, token);
  }

  private project(row: { id: string; emailNormalized: string; proposedRole: Role; status: string; expiresAt: Date | null }) {
    return { id: row.id, email: row.emailNormalized, role: row.proposedRole, status: row.status, expiresAt: row.expiresAt };
  }

  async revoke(orgId: string, invitationId: string, actorValue: Actor | null, identityId: string | null, requestId: string): Promise<void> {
    const actor = this.authorize(actorValue, identityId, orgId, 'invitation.manage', requestId);
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.invitation.findFirst({ where: { id: invitationId, organizationId: orgId }, select: { id: true, status: true, inviterId: true, membershipId: true } });
      if (!row) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invitation not found.', requestId });
      if (!['sent', 'awaiting_approval'].includes(row.status) || (row.inviterId !== actor.membershipId && actor.role !== 'organization_admin' && actor.role !== 'managing_partner')) throw new ConflictException({ code: 'INVITATION_NOT_REVOCABLE', message: 'This invitation cannot be revoked.', requestId });
      await tx.invitation.updateMany({ where: { id: invitationId, organizationId: orgId, status: { in: [...activeStates] } }, data: { status: 'revoked', tokenHash: null, expiresAt: null } });
      await tx.membership.updateMany({ where: { id: row.membershipId, organizationId: orgId, state: 'invited' }, data: { state: 'deactivated' } });
      await tx.roleApproval.updateMany({ where: { invitationId, organizationId: orgId, decision: 'requested' }, data: { decision: 'cancelled', decidedAt: new Date(), approverId: actor.membershipId } });
      await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.revoked', targetType: 'invitation', targetId: invitationId, requestId });
    });
  }

  async resend(orgId: string, invitationId: string, actorValue: Actor | null, identityId: string | null, requestId: string): Promise<unknown> {
    this.authorize(actorValue, identityId, orgId, 'invitation.manage', requestId);
    const token = generateInvitationToken();
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const row = await tx.invitation.findFirst({ where: { id: invitationId, organizationId: orgId }, select: { id: true, status: true, proposedRole: true, emailNormalized: true, roleApprovals: { orderBy: { createdAt: 'desc' }, take: 1, select: { decision: true, role: true } } } });
      if (!row || !['sent', 'expired'].includes(row.status)) throw new ConflictException({ code: 'INVITATION_NOT_RESENDABLE', message: 'This invitation cannot be resent.', requestId });
      if ((row.proposedRole === 'organization_admin' || row.proposedRole === 'managing_partner') && row.roleApprovals[0]?.decision !== 'approved') throw new ConflictException({ code: 'APPROVAL_REQUIRED', message: 'A current second-person approval is required.', requestId });
      const updated = await tx.invitation.updateMany({ where: { id: invitationId, organizationId: orgId, status: { in: ['sent', 'expired'] } }, data: { status: 'sent', tokenHash: hashInvitationToken(token), expiresAt: new Date(now.getTime() + INVITATION_LIFETIME_MS) } });
      if (updated.count !== 1) throw new ConflictException({ code: 'INVITATION_CHANGED', message: 'Invitation changed; refresh and try again.', requestId });
      await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.resent', targetType: 'invitation', targetId: invitationId, requestId });
      return { email: row.emailNormalized, id: row.id, role: row.proposedRole, status: 'sent', expiresAt: new Date(now.getTime() + INVITATION_LIFETIME_MS) };
    });
    await this.send(orgId, result.email, token);
    return result;
  }

  async transferOwner(orgId: string, invitationId: string, ownerId: string, actorValue: Actor | null, identityId: string | null, requestId: string): Promise<void> {
    this.authorize(actorValue, identityId, orgId, 'invitation.manage', requestId);
    await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findFirst({ where: { id: invitationId, organizationId: orgId, status: { in: [...activeStates] } }, select: { id: true, ownerId: true } });
      const owner = await tx.membership.findFirst({ where: { id: ownerId, organizationId: orgId, state: 'active', role: { in: ['organization_admin', 'managing_partner'] } }, select: { id: true } });
      if (!invitation || !owner || !invitation.ownerId) throw new ConflictException({ code: 'OWNER_NOT_ELIGIBLE', message: 'Choose an active invitation manager in this firm.', requestId });
      const changed = await tx.invitation.updateMany({ where: { id: invitationId, organizationId: orgId, status: { in: [...activeStates] }, ownerId: invitation.ownerId }, data: { ownerId } });
      if (changed.count !== 1) throw new ConflictException({ code: 'INVITATION_CHANGED', message: 'Invitation changed; refresh and try again.', requestId });
      await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.owner_changed', targetType: 'invitation', targetId: invitationId, requestId });
    });
  }

  async changeRole(orgId: string, invitationId: string, nextRole: Role, actorValue: Actor | null, identityId: string | null, requestId: string): Promise<unknown> {
    const actor = this.authorize(actorValue, identityId, orgId, 'role.assign', requestId);
    if (!validStaffRoles.includes(nextRole)) throw new InvitationFlowError('VALIDATION_ERROR', 'Choose a valid staff role.', 400);
    const privileged = nextRole === 'organization_admin' || nextRole === 'managing_partner';
    const token = privileged ? null : generateInvitationToken();
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const row = await tx.invitation.findFirst({ where: { id: invitationId, organizationId: orgId, status: { in: [...activeStates] } }, select: { id: true, membershipId: true, emailNormalized: true, proposedRole: true, status: true } });
      if (!row || row.proposedRole === nextRole) throw new ConflictException({ code: 'INVITATION_NOT_CHANGEABLE', message: 'This invitation role cannot be changed.', requestId });
      await tx.roleApproval.updateMany({ where: { invitationId, organizationId: orgId, decision: 'requested' }, data: { decision: 'voided', decidedAt: now } });
      const updated = await tx.invitation.updateMany({ where: { id: invitationId, organizationId: orgId, status: row.status, proposedRole: row.proposedRole }, data: { proposedRole: nextRole, status: privileged ? 'awaiting_approval' : 'sent', tokenHash: token ? hashInvitationToken(token) : null, expiresAt: token ? new Date(now.getTime() + INVITATION_LIFETIME_MS) : null, roleAckRequired: false } });
      if (updated.count !== 1) throw new ConflictException({ code: 'INVITATION_CHANGED', message: 'Invitation changed; refresh and try again.', requestId });
      await tx.membership.updateMany({ where: { id: row.membershipId, organizationId: orgId, state: 'invited' }, data: { role: nextRole } });
      if (privileged) await tx.roleApproval.create({ data: { organizationId: orgId, membershipId: row.membershipId, invitationId, role: nextRole, requesterId: actor.membershipId, decision: 'requested' } });
      await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.role_changed', targetType: 'invitation', targetId: invitationId, requestId });
      return { id: row.id, email: row.emailNormalized, role: nextRole, status: privileged ? 'awaiting_approval' : 'sent', expiresAt: token ? new Date(now.getTime() + INVITATION_LIFETIME_MS) : null };
    });
    if (token) await this.send(orgId, result.email, token);
    return result;
  }

  async decide(orgId: string, invitationId: string, actorValue: Actor | null, identityId: string | null, requestId: string, decision: 'approve' | 'reject', reason: string): Promise<unknown> {
    const actor = this.authorize(actorValue, identityId, orgId, 'role.approve_privileged', requestId);
    if (decision === 'reject' && reason.trim().length < 3) throw new InvitationFlowError('VALIDATION_ERROR', 'Give a short reason for rejecting this role.', 400);
    const token = decision === 'approve' ? generateInvitationToken() : null;
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const row = await tx.invitation.findFirst({ where: { id: invitationId, organizationId: orgId, status: 'awaiting_approval' }, select: { id: true, emailNormalized: true, proposedRole: true, membershipId: true, roleApprovals: { where: { decision: 'requested' }, orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, requesterId: true, requester: { select: { identityId: true } } } } } });
      const request = row?.roleApprovals[0];
      if (!row || !request) throw new ConflictException({ code: 'APPROVAL_STALE', message: 'This approval request is no longer current.', requestId });
      if (!request.requesterId || request.requesterId === actor.membershipId || request.requester?.identityId === actor.identityId) throw new ForbiddenException({ code: 'SECOND_PERSON_REQUIRED', message: 'A different person in this firm must decide this request.', requestId });
      const changed = await tx.roleApproval.updateMany({ where: { id: request.id, invitationId, organizationId: orgId, decision: 'requested', requesterId: { not: actor.membershipId } }, data: { decision: decision === 'approve' ? 'approved' : 'rejected', approverId: actor.membershipId, decidedAt: now, reason: decision === 'reject' ? reason.trim() : null } });
      if (changed.count !== 1) throw new ConflictException({ code: 'APPROVAL_STALE', message: 'This approval request was already decided.', requestId });
      if (decision === 'reject') {
        await tx.invitation.updateMany({ where: { id: invitationId, organizationId: orgId, status: 'awaiting_approval' }, data: { status: 'rejected' } });
        await tx.membership.updateMany({ where: { id: row.membershipId, organizationId: orgId, state: 'invited' }, data: { state: 'deactivated' } });
        await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.rejected', targetType: 'invitation', targetId: invitationId, requestId });
        return null;
      }
      const expiresAt = new Date(now.getTime() + INVITATION_LIFETIME_MS);
      const updated = await tx.invitation.updateMany({ where: { id: invitationId, organizationId: orgId, status: 'awaiting_approval', proposedRole: row.proposedRole }, data: { status: 'sent', tokenHash: hashInvitationToken(token!), expiresAt } });
      if (updated.count !== 1) throw new ConflictException({ code: 'APPROVAL_STALE', message: 'Invitation changed during approval.', requestId });
      await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: 'invitation.approved', targetType: 'invitation', targetId: invitationId, requestId });
      return { email: row.emailNormalized, id: row.id, role: row.proposedRole, status: 'sent', expiresAt };
    });
    if (result && token) await this.send(orgId, result.email, token);
    return result;
  }

  async accept(input: { token: string; fullName: string; phone: string; password?: string }, identityId: string | null, requestId: string): Promise<{ organizationId: string; role: Role; alreadySignedIn: boolean }> {
    if (!input.token || input.token.length > 100 || input.fullName.trim().length < 1 || input.phone.trim().length < 3) throw new InvitationFlowError('VALIDATION_ERROR', 'Complete the required profile fields.', 400);
    const tokenHash = hashInvitationToken(input.token);
    const snapshot = await this.prisma.invitation.findUnique({ where: { tokenHash }, select: { id: true, organizationId: true, membershipId: true, emailNormalized: true, proposedRole: true, status: true, tokenHash: true, expiresAt: true, roleAckRequired: true, membership: { select: { identityId: true } }, roleApprovals: { where: { decision: 'approved' }, orderBy: { createdAt: 'desc' }, take: 1, select: { role: true } } } });
    if (!snapshot || !matchesInvitation(snapshot, input.token, snapshot.emailNormalized, new Date())) throw new NotFoundException({ code: 'INVITATION_INVALID', message: 'This invitation link is invalid or expired.', requestId });
    const existingIdentity = await this.prisma.identity.findUnique({ where: { email: snapshot.emailNormalized }, select: { id: true, emailVerifiedAt: true } });
    if (existingIdentity && existingIdentity.id !== identityId) throw new ConflictException({ code: 'LOGIN_REQUIRED', message: 'Sign in with the invited email before accepting this invitation.', requestId });
    if (!existingIdentity && identityId) throw new ConflictException({ code: 'EMAIL_MISMATCH', message: 'Sign out before registering the invited account.', requestId });
    if (!existingIdentity && (!input.password || !isPasswordValid(input.password))) throw new InvitationFlowError('VALIDATION_ERROR', 'Use a password with at least 12 characters.', 400);
    const passwordHash = !existingIdentity && input.password ? await this.passwords.hashPassword(input.password) : null;
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findUnique({ where: { id: snapshot.id }, select: { id: true, organizationId: true, membershipId: true, emailNormalized: true, proposedRole: true, status: true, tokenHash: true, expiresAt: true, roleAckRequired: true } });
      const approvedRole = snapshot.roleApprovals[0]?.role;
      const approvalCurrent = (invitation?.proposedRole !== 'organization_admin' && invitation?.proposedRole !== 'managing_partner') || approvedRole === invitation?.proposedRole;
      if (!invitation || !approvalCurrent || !matchesInvitation(invitation, input.token, snapshot.emailNormalized, now)) throw new ConflictException({ code: 'INVITATION_CHANGED', message: 'This invitation is no longer current.', requestId });
      const claimed = await tx.invitation.updateMany({ where: { id: snapshot.id, organizationId: snapshot.organizationId, membershipId: snapshot.membershipId, status: 'sent', tokenHash, expiresAt: { gt: now } }, data: { status: 'accepted', tokenHash: null } });
      if (claimed.count !== 1) throw new ConflictException({ code: 'INVITATION_USED', message: 'This invitation link has already been used.', requestId });
      const identity = existingIdentity
        ? await tx.identity.update({ where: { id: existingIdentity.id }, data: { fullName: input.fullName.trim(), phone: input.phone.trim(), emailVerifiedAt: existingIdentity.emailVerifiedAt ?? now }, select: { id: true } })
        : await tx.identity.create({ data: { email: snapshot.emailNormalized, emailVerifiedAt: now, fullName: input.fullName.trim(), phone: input.phone.trim(), passwordHash: passwordHash! }, select: { id: true } });
      const member = await tx.membership.updateMany({ where: { id: snapshot.membershipId, organizationId: snapshot.organizationId, emailNormalized: snapshot.emailNormalized, state: 'invited' }, data: { identityId: identity.id, role: invitation.proposedRole, state: 'active', activatedAt: now } });
      if (member.count !== 1) throw new ConflictException({ code: 'MEMBERSHIP_CHANGED', message: 'The firm membership changed before acceptance.', requestId });
      await appendAudit(tx, { organizationId: snapshot.organizationId, actorId: identity.id, action: 'invitation.accepted', targetType: 'invitation', targetId: snapshot.id, requestId });
      return { organizationId: snapshot.organizationId, role: invitation.proposedRole, alreadySignedIn: existingIdentity !== null };
    });
  }

  async members(orgId: string, actorValue: Actor | null, identityId: string | null, requestId: string, state?: string, role?: Role): Promise<unknown[]> {
    this.authorize(actorValue, identityId, orgId, 'invitation.manage', requestId);
    const allowedStates = ['invited', 'pending', 'active', 'suspended', 'deactivated'];
    if (state && !allowedStates.includes(state)) throw new InvitationFlowError('VALIDATION_ERROR', 'Unknown membership state.', 400);
    if (role && !allRoles.includes(role)) throw new InvitationFlowError('VALIDATION_ERROR', 'Unknown role.', 400);
    const rows = await this.prisma.membership.findMany({ where: { organizationId: orgId, ...(state ? { state: state as never } : {}), ...(role ? { role } : {}) }, orderBy: { createdAt: 'asc' }, select: { id: true, emailNormalized: true, role: true, state: true, createdAt: true, activatedAt: true, identity: { select: { id: true, fullName: true } } } });
    return rows.map((row) => ({ id: row.id, email: row.emailNormalized, role: row.role, state: row.state, createdAt: row.createdAt, activatedAt: row.activatedAt, identity: row.identity }));
  }

  async transitionMember(orgId: string, membershipId: string, actorValue: Actor | null, identityId: string | null, requestId: string, action: 'suspend' | 'reactivate'): Promise<void> {
    this.authorize(actorValue, identityId, orgId, 'member.offboard', requestId);
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM organization WHERE id = ${orgId}::uuid FOR UPDATE`;
      const target = await tx.membership.findFirst({ where: { id: membershipId, organizationId: orgId }, select: { id: true, identityId: true, role: true, state: true } });
      if (!target) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Member not found.', requestId });
      if (action === 'suspend' && target.state !== 'active') throw new ConflictException({ code: 'INVALID_STATE', message: 'Only an active member can be suspended.', requestId });
      if (action === 'reactivate' && target.state !== 'suspended') throw new ConflictException({ code: 'INVALID_STATE', message: 'Only a suspended member can be reactivated.', requestId });
      if (action === 'suspend' && target.role === 'organization_admin') {
        const count = await tx.membership.count({ where: { organizationId: orgId, role: 'organization_admin', state: 'active' } });
        if (count <= 1) throw new ConflictException({ code: 'LAST_ADMIN', message: 'The last active Organization Admin cannot be suspended.', requestId });
      }
      const next = action === 'suspend' ? 'suspended' : 'active';
      const updated = await tx.membership.updateMany({ where: { id: membershipId, organizationId: orgId, state: target.state }, data: { state: next } });
      if (updated.count !== 1) throw new ConflictException({ code: 'MEMBERSHIP_CHANGED', message: 'Membership changed; refresh and try again.', requestId });
      await appendAudit(tx, { organizationId: orgId, actorId: identityId, action: action === 'suspend' ? 'membership.suspended' : 'membership.reactivated', targetType: 'membership', targetId: membershipId, requestId });
    });
  }
}
