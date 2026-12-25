import { Injectable } from '@nestjs/common';
import type { Actor, MatterAccess } from '../access/access-policy';
import { appendAudit } from '../common/audit/audit-writer';
import { PrismaService } from '../common/prisma/prisma.service';
import type { AcceptIntakeInput } from './matters.dto';

export type MatterErrorCode = 'NOT_FOUND' | 'INVALID_STATE' | 'LAWYER_NOT_FOUND' | 'VALIDATION_ERROR';
export type MatterResult<T> = { ok: true; data: T } | { ok: false; code: MatterErrorCode; message: string };

const matterSelect = {
  id: true,
  organizationId: true,
  number: true,
  title: true,
  clientId: true,
  intakeRequestId: true,
  responsibleLawyerId: true,
  state: true,
  billingModel: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class MattersService {
  constructor(private readonly prisma: PrismaService) {}

  async decideIntake(
    organizationId: string,
    intakeRequestId: string,
    actorIdentityId: string,
    actorMembershipId: string,
    requestId: string,
    decision: 'accept' | 'reject',
    input: AcceptIntakeInput | { reason: string },
    now = new Date(),
  ): Promise<MatterResult<unknown>> {
    return this.prisma.$transaction(async (tx) => {
      const intake = await tx.intakeRequest.findFirst({
        where: { id: intakeRequestId, organizationId },
        select: { id: true, clientId: true, state: true, conflictResult: true },
      });
      if (!intake) return { ok: false as const, code: 'NOT_FOUND' as const, message: 'Intake request not found' };
      if (intake.state !== 'awaiting_approval' || !intake.conflictResult) {
        return { ok: false as const, code: 'INVALID_STATE' as const, message: 'Only an intake with a recorded conflict result can be decided' };
      }

      if (decision === 'reject') {
        const reason = (input as { reason: string }).reason.trim();
        const changed = await tx.intakeRequest.updateMany({
          where: { id: intakeRequestId, organizationId, state: 'awaiting_approval', conflictResult: { not: null } },
          data: { state: 'rejected', decidedById: actorMembershipId, decidedAt: now, decisionReason: reason },
        });
        if (changed.count !== 1) return { ok: false as const, code: 'INVALID_STATE' as const, message: 'Intake request changed before the decision could be saved' };
        await appendAudit(tx, { organizationId, actorId: actorIdentityId, action: 'intake.rejected', targetType: 'intake_request', targetId: intakeRequestId, requestId, at: now });
        return { ok: true as const, data: { id: intakeRequestId, organizationId, state: 'rejected' as const, decidedAt: now } };
      }

      const accept = input as AcceptIntakeInput;
      if (!intake.clientId) return { ok: false as const, code: 'VALIDATION_ERROR' as const, message: 'Link a same-firm client before accepting this intake' };
      const reason = accept.reason?.trim() ?? '';
      if (intake.conflictResult === 'potential_conflict' && reason.length < 3) {
        return { ok: false as const, code: 'VALIDATION_ERROR' as const, message: 'A written reason is required to accept a potential conflict' };
      }
      const lawyer = await tx.membership.findFirst({
        where: { id: accept.responsibleLawyerId, organizationId, role: 'lawyer', state: 'active', identityId: { not: null } },
        select: { id: true },
      });
      if (!lawyer) return { ok: false as const, code: 'LAWYER_NOT_FOUND' as const, message: 'Choose an active lawyer in this firm' };

      const changed = await tx.intakeRequest.updateMany({
        where: { id: intakeRequestId, organizationId, state: 'awaiting_approval', conflictResult: { not: null } },
        data: { state: 'accepted', decidedById: actorMembershipId, decidedAt: now, decisionReason: reason || null },
      });
      if (changed.count !== 1) return { ok: false as const, code: 'INVALID_STATE' as const, message: 'Intake request changed before the decision could be saved' };

      const year = now.getUTCFullYear();
      const sequence = await tx.matterSequence.upsert({
        where: { organizationId_year: { organizationId, year } },
        create: { organizationId, year, lastValue: 1 },
        update: { lastValue: { increment: 1 } },
        select: { lastValue: true },
      });
      const matterNumber = `LEX-MAT-${year}-${String(sequence.lastValue).padStart(3, '0')}`;
      const matter = await tx.matter.create({
        data: {
          organizationId,
          number: matterNumber,
          title: accept.title,
          clientId: intake.clientId,
          intakeRequestId,
          responsibleLawyerId: lawyer.id,
          billingModel: accept.billingModel,
          members: { create: { membershipId: lawyer.id } },
        },
        select: matterSelect,
      });
      await tx.party.updateMany({
        where: { organizationId, intakeRequestId },
        data: { matterId: matter.id },
      });
      await appendAudit(tx, { organizationId, actorId: actorIdentityId, action: 'intake.accepted', targetType: 'intake_request', targetId: intakeRequestId, requestId, at: now });
      await appendAudit(tx, { organizationId, actorId: actorIdentityId, action: 'matter.created', targetType: 'matter', targetId: matter.id, requestId, matterNumber, billingModel: accept.billingModel, at: now });
      await appendAudit(tx, { organizationId, actorId: actorIdentityId, action: 'matter.lawyer_assigned', targetType: 'matter', targetId: matter.id, requestId, assignedMembershipId: lawyer.id, at: now });
      return { ok: true as const, data: matter };
    });
  }

  async accessFor(organizationId: string, matterId: string, membershipId: string): Promise<MatterAccess | null> {
    const matter = await this.prisma.matter.findFirst({
      where: { id: matterId, organizationId },
      select: { id: true, responsibleLawyerId: true, members: { where: { membershipId, removedAt: null }, select: { id: true }, take: 1 } },
    });
    if (!matter) return null;
    const responsible = matter.responsibleLawyerId === membershipId;
    return {
      organizationId,
      matterId: matter.id,
      membershipId,
      assigned: matter.members.length > 0 || responsible,
      responsible,
      granted: false,
    };
  }

  async list(organizationId: string, actor: Actor): Promise<unknown[]> {
    const isPartner = actor.role === 'managing_partner';
    return this.prisma.matter.findMany({
      where: {
        organizationId,
        ...(isPartner ? {} : { OR: [
          { responsibleLawyerId: actor.membershipId },
          { members: { some: { membershipId: actor.membershipId, removedAt: null } } },
        ] }),
      },
      select: { ...matterSelect, client: { select: { id: true, name: true, type: true } }, responsibleLawyer: { select: { id: true, role: true, identity: { select: { fullName: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(organizationId: string, matterId: string, actor: Actor): Promise<MatterResult<unknown>> {
    const isPartner = actor.role === 'managing_partner';
    const matter = await this.prisma.matter.findFirst({
      where: {
        id: matterId,
        organizationId,
        ...(isPartner ? {} : { OR: [
          { responsibleLawyerId: actor.membershipId },
          { members: { some: { membershipId: actor.membershipId, removedAt: null } } },
        ] }),
      },
      select: {
        ...matterSelect,
        client: { select: { id: true, name: true, type: true, status: true } },
        responsibleLawyer: { select: { id: true, role: true, identity: { select: { fullName: true } } } },
        members: { where: { removedAt: null }, select: { membershipId: true, membership: { select: { role: true, identity: { select: { fullName: true } } } } } },
        parties: { select: { id: true, name: true, kind: true } },
      },
    });
    if (!matter) return { ok: false, code: 'NOT_FOUND', message: 'Matter not found' };
    return { ok: true, data: matter };
  }

  async assignLawyer(
    organizationId: string,
    matterId: string,
    membershipId: string,
    actorIdentityId: string,
    requestId: string,
    now = new Date(),
  ): Promise<MatterResult<unknown>> {
    return this.prisma.$transaction(async (tx) => {
      const matter = await tx.matter.findFirst({ where: { id: matterId, organizationId }, select: { id: true } });
      if (!matter) return { ok: false as const, code: 'NOT_FOUND' as const, message: 'Matter not found' };
      const lawyer = await tx.membership.findFirst({ where: { id: membershipId, organizationId, role: 'lawyer', state: 'active', identityId: { not: null } }, select: { id: true } });
      if (!lawyer) return { ok: false as const, code: 'LAWYER_NOT_FOUND' as const, message: 'Choose an active lawyer in this firm' };
      const existing = await tx.matterMember.findUnique({ where: { organizationId_matterId_membershipId: { organizationId, matterId, membershipId } }, select: { id: true, removedAt: true } });
      if (existing?.removedAt === null) return { ok: true as const, data: { matterId, membershipId, alreadyAssigned: true } };
      await tx.matterMember.upsert({
        where: { organizationId_matterId_membershipId: { organizationId, matterId, membershipId } },
        create: { organizationId, matterId, membershipId },
        update: { removedAt: null },
      });
      await appendAudit(tx, { organizationId, actorId: actorIdentityId, action: 'matter.lawyer_assigned', targetType: 'matter', targetId: matterId, requestId, assignedMembershipId: membershipId, at: now });
      return { ok: true as const, data: { matterId, membershipId, alreadyAssigned: false } };
    });
  }
}
