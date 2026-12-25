import {
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Param,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { ApiError } from '@lexora/shared';
import { randomUUID } from 'node:crypto';

import { checkAccess } from '../access/access-policy';
import { REQUEST_CONTEXT_RESOLVER, type RequestContextResolver } from '../clients-intake/clients-intake.controller';
import { DashboardService } from './dashboard.service';

function apiError(code: string, message: string, requestId: string): ApiError {
  return { code, message, requestId };
}

@Controller('orgs/:orgId/dashboard')
export class DashboardController {
  constructor(
    private readonly dashboard: DashboardService,
    @Inject(REQUEST_CONTEXT_RESOLVER) private readonly contextResolver: RequestContextResolver,
  ) {}

  @Get()
  async getOverview(@Param('orgId') organizationId: string, @Req() request: unknown) {
    const context = await this.contextResolver.resolve(request, organizationId);
    const requestId = context.requestId ?? randomUUID();
    const access = checkAccess(context.sessionIdentityId, context.actor, organizationId, 'dashboard.view');
    if (access === 401) throw new UnauthorizedException(apiError('UNAUTHENTICATED', 'Authentication required', requestId));
    if (access === 403 || !context.actor) throw new ForbiddenException(apiError('FORBIDDEN', 'You do not have permission for this dashboard', requestId));
    return this.dashboard.getOverview(organizationId, context.actor);
  }
}
