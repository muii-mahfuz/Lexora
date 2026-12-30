import { Injectable } from '@nestjs/common';
import type { Role } from '@lexora/shared';

import { PrismaService } from '../common/prisma/prisma.service';
import type { Actor } from '../access/access-policy';
import { firmPermissions, type Permission } from '../access/permissions';

export interface ActiveFirmContext {
  organizationId: string;
  organizationName: string;
  membershipId: string;
  role: Role;
  /** For building menus only. Every endpoint checks access again. */
  permissions: Permission[];
}

export interface SafeAuthContext {
  identity: { id: string; fullName: string; email: string };
  memberships: ActiveFirmContext[];
}

@Injectable()
export class AuthContextService {
  constructor(private readonly prisma: PrismaService) {}

  async getSafeContext(identityId: string): Promise<SafeAuthContext | null> {
    const identity = await this.prisma.identity.findUnique({
      where: { id: identityId },
      select: {
        id: true,
        fullName: true,
        email: true,
        memberships: {
          where: { state: 'active' },
          select: {
            id: true,
            organizationId: true,
            role: true,
            organization: { select: { name: true } },
          },
        },
      },
    });
    if (!identity) return null;
    const memberships = identity.memberships
      .map((membership) => ({
        organizationId: membership.organizationId,
        organizationName: membership.organization.name,
        membershipId: membership.id,
        role: membership.role as Role,
        permissions: firmPermissions(membership.role as Role),
      }))
      .sort((a, b) => a.organizationName.localeCompare(b.organizationName));
    return {
      identity: { id: identity.id, fullName: identity.fullName, email: identity.email },
      memberships,
    };
  }

  async getActor(identityId: string, organizationId: string): Promise<Actor | null> {
    const membership = await this.prisma.membership.findFirst({
      where: { identityId, organizationId, state: 'active' },
      select: { id: true, organizationId: true, identityId: true, state: true, role: true },
    });
    if (!membership || membership.identityId !== identityId) return null;
    return {
      identityId,
      organizationId: membership.organizationId,
      membershipId: membership.id,
      state: membership.state,
      role: membership.role as Role,
    };
  }
}
