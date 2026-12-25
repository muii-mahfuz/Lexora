import { ForbiddenException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import type { RequestContextResolver, RequestAuthContext } from '../clients-intake/clients-intake.controller';
import { AuthContextService } from './auth-context.service';
import { SessionService } from './session.service';
import { hasTrustedOrigin, readSessionCookie, type HeaderRequest } from './browser-security';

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
    const identityId = await this.sessions.authenticate(sessionId);
    const actor = identityId
      ? await this.contexts.getActor(identityId, organizationId)
      : null;
    return {
      sessionIdentityId: identityId,
      sessionId,
      actor,
      requestId,
    };
  }
}
