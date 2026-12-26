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
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import type { ApiError } from '@lexora/shared';
import { randomUUID } from 'node:crypto';

import { Actor, checkAccess } from '../access/access-policy';
import type { Permission } from '../access/permissions';
import {
  validateCreateClientInput,
  validateCreateIntakeRequestInput,
  validateRecordConflictResultInput,
} from './clients-intake.dto';
import { ClientsIntakeService, ServiceErrorCode } from './clients-intake.service';
import { isIntakeState, type IntakeState } from './intake-state';

export interface RequestAuthContext {
  sessionIdentityId: string | null;
  sessionId?: string;
  actor: Actor | null;
  requestId?: string;
}

export interface RequestContextResolver {
  resolve(request: unknown, organizationId: string): Promise<RequestAuthContext>;
}

export const REQUEST_CONTEXT_RESOLVER = Symbol('REQUEST_CONTEXT_RESOLVER');

function makeApiError(
  code: string,
  message: string,
  requestId: string,
  fields?: Record<string, string>,
): ApiError {
  return {
    code,
    message,
    ...(fields ? { fields } : {}),
    requestId,
  };
}

function throwForServiceError(
  code: ServiceErrorCode,
  message: string,
  requestId: string,
): never {
  if (code === 'INVALID_STATE') {
    throw new ConflictException(makeApiError('INVALID_STATE', message, requestId));
  }
  throw new NotFoundException(makeApiError(code, message, requestId));
}

@Controller('orgs/:orgId')
export class ClientsIntakeController {
  constructor(
    private readonly service: ClientsIntakeService,
    @Inject(REQUEST_CONTEXT_RESOLVER)
    private readonly contextResolver: RequestContextResolver,
  ) {}

  private async authorize(
    req: unknown,
    organizationId: string,
    permission: Permission,
  ): Promise<{ actor: Actor; requestId: string }> {
    const context = await this.contextResolver.resolve(req, organizationId);
    const requestId = context.requestId ?? randomUUID();

    const decision = checkAccess(
      context.sessionIdentityId,
      context.actor,
      organizationId,
      permission,
    );

    if (decision === 401) {
      throw new UnauthorizedException(
        makeApiError('UNAUTHENTICATED', 'Authentication required', requestId),
      );
    }
    if (decision === 403 || !context.actor) {
      throw new ForbiddenException(
        makeApiError('FORBIDDEN', 'You do not have permission for this action', requestId),
      );
    }

    return { actor: context.actor, requestId };
  }

  @Post('clients')
  async createClient(
    @Param('orgId') orgId: string,
    @Body() body: unknown,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.authorize(req, orgId, 'client.manage');
    const parsed = validateCreateClientInput(body);
    if (!parsed.ok) {
      throw new BadRequestException(
        makeApiError('VALIDATION_ERROR', 'Invalid client payload', requestId, parsed.fields),
      );
    }
    const result = await this.service.createClient(
      orgId,
      parsed.value,
      actor.identityId,
      requestId,
    );
    return result.data;
  }

  @Get('clients')
  async listClients(@Param('orgId') orgId: string, @Req() req: unknown) {
    await this.authorize(req, orgId, 'client.manage');
    const result = await this.service.listClients(orgId);
    return result.data;
  }

  @Get('clients/:id')
  async getClient(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Req() req: unknown,
  ) {
    const { requestId } = await this.authorize(req, orgId, 'client.manage');
    const result = await this.service.getClientById(orgId, id);
    if (!result.ok) {
      throwForServiceError(result.code, result.message, requestId);
    }
    return result.data;
  }

  @Post('intake-requests')
  async createIntakeRequest(
    @Param('orgId') orgId: string,
    @Body() body: unknown,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.authorize(req, orgId, 'intake.register');
    const parsed = validateCreateIntakeRequestInput(body);
    if (!parsed.ok) {
      throw new BadRequestException(
        makeApiError(
          'VALIDATION_ERROR',
          'Invalid intake request payload',
          requestId,
          parsed.fields,
        ),
      );
    }
    const result = await this.service.createIntakeRequest(
      orgId,
      actor.membershipId,
      parsed.value,
      actor.identityId,
      requestId,
    );
    if (!result.ok) {
      throwForServiceError(result.code, result.message, requestId);
    }
    return result.data;
  }

  @Get('intake-requests')
  async listIntakeRequests(
    @Param('orgId') orgId: string,
    @Query('state') state: IntakeState | undefined,
    @Req() req: unknown,
  ) {
    const { requestId } = await this.authorize(req, orgId, 'intake.register');
    if (state !== undefined && !isIntakeState(state)) {
      throw new BadRequestException(
        makeApiError('VALIDATION_ERROR', 'Invalid intake state filter', requestId, {
          state: 'Must be a valid intake state',
        }),
      );
    }
    const result = await this.service.listIntakeRequests(orgId, state);
    return result.data;
  }

  @Get('intake-requests/:id')
  async getIntakeRequest(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Req() req: unknown,
  ) {
    const { requestId } = await this.authorize(req, orgId, 'intake.register');
    const result = await this.service.getIntakeRequestById(orgId, id);
    if (!result.ok) {
      throwForServiceError(result.code, result.message, requestId);
    }
    return result.data;
  }

  @Post('intake-requests/:id/conflict-check')
  @HttpCode(200)
  async runConflictCheck(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.authorize(req, orgId, 'intake.conflict_check');
    const result = await this.service.runConflictCheck(
      orgId,
      id,
      actor.identityId,
      requestId,
    );
    if (!result.ok) {
      throwForServiceError(result.code, result.message, requestId);
    }
    return result.data;
  }

  @Get('intake-requests/:id/conflict-matches')
  async listConflictMatches(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Req() req: unknown,
  ) {
    const { requestId } = await this.authorize(req, orgId, 'intake.conflict_check');
    const result = await this.service.listConflictMatches(orgId, id);
    if (!result.ok) {
      throwForServiceError(result.code, result.message, requestId);
    }
    return result.data;
  }

  @Post('intake-requests/:id/conflict-result')
  @HttpCode(200)
  async recordConflictResult(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.authorize(
      req,
      orgId,
      'intake.conflict_check',
    );
    const parsed = validateRecordConflictResultInput(body);
    if (!parsed.ok) {
      throw new BadRequestException(
        makeApiError(
          'VALIDATION_ERROR',
          'Invalid conflict result payload',
          requestId,
          parsed.fields,
        ),
      );
    }
    const result = await this.service.recordConflictResult(
      orgId,
      actor.identityId,
      actor.membershipId,
      id,
      parsed.value,
      requestId,
    );
    if (!result.ok) {
      throwForServiceError(result.code, result.message, requestId);
    }
    return result.data;
  }
}

