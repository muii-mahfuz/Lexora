import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import type { RequestContextResolver, RequestAuthContext } from '../access/request-context';
import { isUuid } from '../common/uuid';
import { AuthContextService } from './auth-context.service';
import { SessionService } from './session.service';
import { BACKGROUND_HEADER, hasTrustedOrigin, readSessionCookie, type HeaderRequest } from './browser-security';

@Injectable()
export class AuthRequestContextResolver implements RequestContextResolver {
  constructor(
    private readonly sessions: SessionService,
    private readonly contexts: AuthContextService,
  ) {}

  async resolve(request: unknown, organizationId: string): Promise<RequestAuthContext> {
    const req = request as HeaderRequest;
    const requestId = randomUUID();
    const method = req.method?.toUpperCase();
    if (method && !['GET', 'HEAD', 'OPTIONS'].includes(method) && !hasTrustedOrigin(req)) {
      throw new ForbiddenException({
        code: 'ORIGIN_NOT_ALLOWED',
        message: 'This browser origin is not allowed.',
        requestId,
      });
    }
    const sessionId = readSessionCookie(req);
    // A caller can only shorten its own session with this header.
    const active = !(method === 'GET' && req.headers?.[BACKGROUND_HEADER] === '1');
    const identityId = await this.sessions.authenticate(sessionId, { active });
    // A malformed firm ID cannot name a firm this person belongs to, so it is denied as 403.
    const actor = identityId && isUuid(organizationId)
      ? await this.contexts.getActor(identityId, organizationId)
      : null;
    const recordId = req.params?.id;
    if (actor && recordId !== undefined && !isUuid(recordId)) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Record not found.', requestId });
    }
    return {
      sessionIdentityId: identityId,
      sessionId,
      actor,
      requestId,
    };
  }
}
