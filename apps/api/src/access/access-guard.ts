import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { MatterState } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { apiError } from '../common/api-error';
import { PrismaService } from '../common/prisma/prisma.service';
import { isUuid } from '../common/uuid';
import { checkAccess, checkMembership, type Actor, type MatterAccess } from './access-policy';
import { hasDefaultPermission, type Permission } from './permissions';
import { REQUEST_CONTEXT_RESOLVER, type RequestContextResolver } from './request-context';

export interface Access {
  actor: Actor;
  requestId: string;
}

export interface MatterRequestAccess extends Access {
  matter: MatterAccess & { state: MatterState };
}

export const MATTER_CLOSED = { code: 'MATTER_CLOSED', message: 'This Matter is closed and can no longer be changed.' } as const;

/**
 * The one place that decides whether a firm request may go on.
 * Every firm endpoint calls `require`, or `requireMatter` when its path names a Matter.
 */
@Injectable()
export class AccessGuard {
  constructor(
    @Inject(REQUEST_CONTEXT_RESOLVER) private readonly contexts: RequestContextResolver,
    private readonly prisma: PrismaService,
  ) {}

  /** Session, Active membership, then permission. */
  async require(request: unknown, organizationId: string, permission: Permission): Promise<Access> {
    const context = await this.contexts.resolve(request, organizationId);
    const requestId = context.requestId ?? randomUUID();
    this.settle(checkAccess(context.sessionIdentityId, context.actor, organizationId, permission), requestId);
    return { actor: context.actor!, requestId };
  }

  /** As `require`, then access to this Matter. Pass `change` when the request would alter the Matter or anything in it. */
  async requireMatter(
    request: unknown,
    organizationId: string,
    matterId: string,
    permission: Permission,
    { change = false }: { change?: boolean } = {},
  ): Promise<MatterRequestAccess> {
    const context = await this.contexts.resolve(request, organizationId);
    const requestId = context.requestId ?? randomUUID();
    const { actor, sessionIdentityId } = context;
    // Settle these before looking, so that nobody without the permission learns which Matters exist.
    this.settle(checkMembership(sessionIdentityId, actor, organizationId), requestId);
    if (!actor || !hasDefaultPermission(actor.role, permission, { assigned: true, responsible: true })) this.settle(403, requestId);

    const matter = isUuid(matterId) ? await this.findMatter(organizationId, matterId, actor!.membershipId) : null;
    if (!matter) throw new NotFoundException(apiError('NOT_FOUND', 'Matter not found', requestId));
    this.settle(checkAccess(sessionIdentityId, actor, organizationId, permission, matterId, matter), requestId);
    if (change && matter.state === 'closed') {
      throw new ConflictException(apiError(MATTER_CLOSED.code, MATTER_CLOSED.message, requestId));
    }
    return { actor: actor!, requestId, matter };
  }

  private settle(result: 'allow' | 401 | 403, requestId: string): void {
    if (result === 401) throw new UnauthorizedException(apiError('UNAUTHENTICATED', 'Authentication required', requestId));
    if (result === 403) throw new ForbiddenException(apiError('FORBIDDEN', 'You do not have permission for this action', requestId));
  }

  private async findMatter(organizationId: string, matterId: string, membershipId: string): Promise<MatterRequestAccess['matter'] | null> {
    const row = await this.prisma.matter.findFirst({
      where: { id: matterId, organizationId },
      select: { id: true, state: true, responsibleLawyerId: true, members: { where: { membershipId, removedAt: null }, select: { id: true }, take: 1 } },
    });
    if (!row) return null;
    const responsible = row.responsibleLawyerId === membershipId;
    return { organizationId, matterId: row.id, membershipId, state: row.state, responsible, assigned: responsible || row.members.length > 0, granted: false };
  }
}
