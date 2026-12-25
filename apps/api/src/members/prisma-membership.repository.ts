import { Injectable } from '@nestjs/common';
import type { Role } from '@lexora/shared';

import type { Actor } from '../access/access-policy';
import { PrismaService } from '../common/prisma/prisma.service';

export interface ActiveLawyerCandidate {
  membershipId: string;
  identityId: string;
  fullName: string;
  email: string;
  role: Role;
}

export interface RedeemInvitationInput {
  tokenHash: string;
  identityId: string;
  verifiedEmail: string;
  now: Date;
}

export type RedeemInvitationResult =
  | {
      ok: true;
      organizationId: string;
      membershipId: string;
      invitationId: string;
      role: Role;
    }
  | {
      ok: false;
      reason: 'not_found' | 'not_redeemable' | 'expired' | 'email_mismatch';
    };

export type SuspendMembershipResult =
  | { ok: true; membershipId: string; state: 'suspended' }
  | {
      ok: false;
      reason: 'not_found' | 'not_active' | 'last_active_admin';
    };

@Injectable()
export class PrismaMembershipRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findActiveActor(
    identityId: string,
    organizationId: string,
  ): Promise<Actor | null> {
    const row = await this.prisma.membership.findFirst({
      where: {
        identityId,
        organizationId,
        state: 'active',
      },
      select: {
        id: true,
        identityId: true,
        organizationId: true,
        role: true,
        state: true,
      },
    });

    if (!row || !row.identityId) {
      return null;
    }

    return {
      identityId: row.identityId,
      organizationId: row.organizationId,
      membershipId: row.id,
      role: row.role,
      state: row.state,
    };
  }

  async listActiveLawyers(
    organizationId: string,
  ): Promise<ActiveLawyerCandidate[]> {
    const rows = await this.prisma.membership.findMany({
      where: {
        organizationId,
        state: 'active',
        role: { in: ['lawyer', 'managing_partner'] },
        identityId: { not: null },
      },
      select: {
        id: true,
        identityId: true,
        role: true,
        identity: {
          select: {
            fullName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return rows
      .filter((row) => row.identityId !== null && row.identity !== null)
      .map((row) => ({
        membershipId: row.id,
        identityId: row.identityId as string,
        fullName: row.identity!.fullName,
        email: row.identity!.email,
        role: row.role,
      }));
  }

  async redeemInvitationAtomically(
    input: RedeemInvitationInput,
  ): Promise<RedeemInvitationResult> {
    const emailNormalized = input.verifiedEmail.trim().toLowerCase();

    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findUnique({
        where: { tokenHash: input.tokenHash },
        select: {
          id: true,
          organizationId: true,
          membershipId: true,
          emailNormalized: true,
          proposedRole: true,
          status: true,
          expiresAt: true,
        },
      });

      if (!invitation) {
        return { ok: false, reason: 'not_found' };
      }

      if (invitation.emailNormalized !== emailNormalized) {
        return { ok: false, reason: 'email_mismatch' };
      }

      if (invitation.status !== 'sent') {
        return { ok: false, reason: 'not_redeemable' };
      }

      if (!invitation.expiresAt || invitation.expiresAt.getTime() <= input.now.getTime()) {
        return { ok: false, reason: 'expired' };
      }

      // Single-use atomic claim: exactly one concurrent caller can win.
      const claimed = await tx.invitation.updateMany({
        where: {
          id: invitation.id,
          organizationId: invitation.organizationId,
          status: 'sent',
          expiresAt: { gt: input.now },
        },
        data: {
          status: 'accepted',
        },
      });

      if (claimed.count !== 1) {
        return { ok: false, reason: 'not_redeemable' };
      }

      // Attach global identity to this firm's membership only; no rights carried from other firms.
      await tx.membership.updateMany({
        where: {
          id: invitation.membershipId,
          organizationId: invitation.organizationId,
        },
        data: {
          identityId: input.identityId,
          role: invitation.proposedRole,
          state: 'active',
          activatedAt: input.now,
        },
      });

      return {
        ok: true,
        organizationId: invitation.organizationId,
        membershipId: invitation.membershipId,
        invitationId: invitation.id,
        role: invitation.proposedRole,
      };
    });
  }

  async suspendMembershipSafely(
    organizationId: string,
    membershipId: string,
  ): Promise<SuspendMembershipResult> {
    return this.prisma.$transaction(async (tx) => {
      // Lock the organization row to serialize last-active-Admin checks.
      await tx.$queryRaw`
        SELECT id FROM organization WHERE id = ${organizationId}::uuid FOR UPDATE
      `;

      const membership = await tx.membership.findFirst({
        where: {
          id: membershipId,
          organizationId,
        },
        select: {
          id: true,
          role: true,
          state: true,
        },
      });

      if (!membership) {
        return { ok: false, reason: 'not_found' };
      }

      if (membership.state !== 'active') {
        return { ok: false, reason: 'not_active' };
      }

      if (membership.role === 'organization_admin') {
        const activeAdmins = await tx.membership.count({
          where: {
            organizationId,
            role: 'organization_admin',
            state: 'active',
          },
        });

        if (activeAdmins <= 1) {
          return { ok: false, reason: 'last_active_admin' };
        }
      }

      await tx.membership.updateMany({
        where: {
          id: membershipId,
          organizationId,
          state: 'active',
        },
        data: {
          state: 'suspended',
        },
      });

      return {
        ok: true,
        membershipId,
        state: 'suspended',
      };
    });
  }
}
