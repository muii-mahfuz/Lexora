import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { ApiError } from '@lexora/shared';
import { randomUUID } from 'node:crypto';

import { checkAccess, type Actor, type MatterAccess } from '../access/access-policy';
import type { Permission } from '../access/permissions';
import {
  REQUEST_CONTEXT_RESOLVER,
  type RequestAuthContext,
  type RequestContextResolver,
} from '../clients-intake/clients-intake.controller';
import {
  validateAcceptIntakeInput,
  validateAssignLawyerInput,
  validateRejectIntakeInput,
} from './matters.dto';
import { MattersService } from './matters.service';

function apiError(code: string, message: string, requestId: string, fields?: Record<string, string>): ApiError {
  return { code, message, ...(fields ? { fields } : {}), requestId };
}

@Controller('orgs/:orgId')
export class MattersController {
  constructor(
    private readonly matters: MattersService,
    @Inject(REQUEST_CONTEXT_RESOLVER) private readonly contextResolver: RequestContextResolver,
  ) {}

  private async authorize(
    req: unknown,
    organizationId: string,
    permission: Permission,
    matterId?: string,
  ): Promise<{ actor: Actor; requestId: string }> {
    const context: RequestAuthContext = await this.contextResolver.resolve(req, organizationId);
    const requestId = context.requestId ?? randomUUID();
    let access: MatterAccess | undefined;
    if (matterId && context.actor) {
      const resolved = await this.matters.accessFor(organizationId, matterId, context.actor.membershipId);
      if (!resolved) throw new NotFoundException(apiError('NOT_FOUND', 'Matter not found', requestId));
      access = resolved;
    }
    const result = checkAccess(context.sessionIdentityId, context.actor, organizationId, permission, matterId, access);
    if (result === 401) throw new UnauthorizedException(apiError('UNAUTHENTICATED', 'Authentication required', requestId));
    if (result === 403 || !context.actor) throw new ForbiddenException(apiError('FORBIDDEN', 'You do not have permission for this action', requestId));
    return { actor: context.actor, requestId };
  }

  private failure(code: string, message: string, requestId: string): never {
    const error = apiError(code, message, requestId);
    if (code === 'NOT_FOUND') throw new NotFoundException(error);
    if (code === 'INVALID_STATE') throw new ConflictException(error);
    throw new BadRequestException(error);
  }

  @Post('intake-requests/:id/accept')
  async acceptIntake(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.authorize(req, orgId, 'intake.decide');
    const parsed = validateAcceptIntakeInput(body);
    if (!parsed.ok) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Invalid matter setup', requestId, parsed.fields));
    const result = await this.matters.decideIntake(orgId, id, actor.identityId, actor.membershipId, requestId, 'accept', parsed.value);
    if (!result.ok) this.failure(result.code, result.message, requestId);
    return result.data;
  }

  @Post('intake-requests/:id/reject')
  @HttpCode(200)
  async rejectIntake(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.authorize(req, orgId, 'intake.decide');
    const parsed = validateRejectIntakeInput(body);
    if (!parsed.ok) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Invalid rejection reason', requestId, parsed.fields));
    const result = await this.matters.decideIntake(orgId, id, actor.identityId, actor.membershipId, requestId, 'reject', parsed.value);
    if (!result.ok) this.failure(result.code, result.message, requestId);
    return result.data;
  }

  @Get('matters')
  async listMatters(@Param('orgId') orgId: string, @Req() req: unknown) {
    const { actor } = await this.authorize(req, orgId, 'matter.view');
    return this.matters.list(orgId, actor);
  }

  @Get('matters/:id')
  async getMatter(@Param('orgId') orgId: string, @Param('id') id: string, @Req() req: unknown) {
    const { actor, requestId } = await this.authorize(req, orgId, 'matter.view', id);
    const result = await this.matters.get(orgId, id, actor);
    if (!result.ok) this.failure(result.code, result.message, requestId);
    return result.data;
  }

  @Post('matters/:id/members')
  async assignLawyer(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.authorize(req, orgId, 'matter.assign', id);
    const parsed = validateAssignLawyerInput(body);
    if (!parsed.ok) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Invalid lawyer assignment', requestId, parsed.fields));
    const result = await this.matters.assignLawyer(orgId, id, parsed.value.membershipId, actor.identityId, requestId);
    if (!result.ok) this.failure(result.code, result.message, requestId);
    return result.data;
  }
}
