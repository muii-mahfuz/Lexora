import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  InternalServerErrorException,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { ApiError } from '@lexora/shared';
import { randomUUID } from 'node:crypto';

import { appendAudit } from '../common/audit/audit-writer';
import { PrismaService } from '../common/prisma/prisma.service';
import { validateLoginDto } from './login.dto';
import { AuthService } from './auth.service';
import type { LoginResult } from './auth.service';
import { AuthContextService } from './auth-context.service';
import type { SafeAuthContext } from './auth-context.service';
import { SessionService } from './session.service';
import {
  clearedSessionCookieValue,
  hasTrustedOrigin,
  readSessionCookie,
  sessionCookieValue,
  type HeaderRequest,
} from './browser-security';

interface HeaderResponse {
  setHeader(name: string, value: string): void;
}

function makeError(code: string, message: string, requestId: string): ApiError {
  return { code, message, requestId };
}

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly contexts: AuthContextService,
    private readonly prisma: PrismaService,
  ) {}

  private requireTrustedOrigin(request: HeaderRequest, requestId: string): void {
    if (!hasTrustedOrigin(request)) {
      throw new ForbiddenException(
        makeError('ORIGIN_NOT_ALLOWED', 'This browser origin is not allowed.', requestId),
      );
    }
  }

  private async audit(event: {
    action: 'auth.login_succeeded' | 'auth.login_failed' | 'auth.logout';
    requestId: string;
    actorId: string | null;
  }): Promise<void> {
    await this.prisma.$transaction((tx) => appendAudit(tx, {
      organizationId: null,
      actorId: event.actorId,
      action: event.action,
      targetType: 'authentication',
      targetId: event.requestId,
      requestId: event.requestId,
    }));
  }

  @Post('auth/login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store, private')
  async login(
    @Body() body: unknown,
    @Req() request: unknown,
    @Res({ passthrough: true }) response: HeaderResponse,
  ) {
    const requestId = randomUUID();
    this.requireTrustedOrigin(request as HeaderRequest, requestId);
    if (!validateLoginDto(body)) {
      throw new BadRequestException(
        makeError('VALIDATION_ERROR', 'Enter a valid email and password.', requestId),
      );
    }

    let login: LoginResult;
    try {
      login = await this.auth.login(body.email, body.password);
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        try {
          await this.audit({ action: 'auth.login_failed', requestId, actorId: null });
        } catch {
          throw new InternalServerErrorException(
            makeError('INTERNAL_ERROR', 'The request could not be completed.', requestId),
          );
        }
        throw new UnauthorizedException(
          makeError('UNAUTHENTICATED', 'Invalid email or password.', requestId),
        );
      }
      throw new InternalServerErrorException(
        makeError('INTERNAL_ERROR', 'The request could not be completed.', requestId),
      );
    }

    let context: SafeAuthContext | null;
    try {
      context = await this.contexts.getSafeContext(login.identityId);
    } catch {
      await this.sessions.logout(login.sessionId);
      throw new InternalServerErrorException(
        makeError('INTERNAL_ERROR', 'The request could not be completed.', requestId),
      );
    }
    if (!context) {
      await this.sessions.logout(login.sessionId);
      throw new InternalServerErrorException(
        makeError('INTERNAL_ERROR', 'The request could not be completed.', requestId),
      );
    }
    try {
      await this.audit({ action: 'auth.login_succeeded', requestId, actorId: context.identity.id });
    } catch {
      await this.sessions.logout(login.sessionId);
      throw new InternalServerErrorException(
        makeError('INTERNAL_ERROR', 'The request could not be completed.', requestId),
      );
    }
    response.setHeader('Set-Cookie', sessionCookieValue(login.sessionId));
    return context;
  }

  @Get('me')
  @Header('Cache-Control', 'no-store, private')
  async me(@Req() request: unknown) {
    const requestId = randomUUID();
    const sessionId = readSessionCookie(request as HeaderRequest);
    const identityId = await this.sessions.authenticate(sessionId);
    if (!identityId) {
      throw new UnauthorizedException(
        makeError('UNAUTHENTICATED', 'Authentication required.', requestId),
      );
    }
    const context = await this.contexts.getSafeContext(identityId);
    if (!context) {
      throw new UnauthorizedException(
        makeError('UNAUTHENTICATED', 'Authentication required.', requestId),
      );
    }
    return context;
  }

  @Post('auth/logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store, private')
  async logout(
    @Req() request: unknown,
    @Res({ passthrough: true }) response: HeaderResponse,
  ): Promise<void> {
    const requestId = randomUUID();
    const req = request as HeaderRequest;
    this.requireTrustedOrigin(req, requestId);
    response.setHeader('Set-Cookie', clearedSessionCookieValue());
    const sessionId = readSessionCookie(req);
    const identityId = await this.sessions.authenticate(sessionId);
    if (sessionId && identityId) {
      await this.sessions.logout(sessionId);
      await this.audit({ action: 'auth.logout', requestId, actorId: identityId });
    }
  }
}
