import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Req,
} from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { apiError } from '../common/api-error';
import {
  validateAcceptIntakeInput,
  validateAssignLawyerInput,
  validateRejectIntakeInput,
} from './matters.dto';
import { MattersService } from './matters.service';

@Controller('orgs/:orgId')
export class MattersController {
  constructor(
    private readonly matters: MattersService,
    private readonly access: AccessGuard,
  ) {}

  private failure(code: string, message: string, requestId: string): never {
    const error = apiError(code, message, requestId);
    if (code === 'NOT_FOUND') throw new NotFoundException(error);
    if (code === 'INVALID_STATE' || code === 'MATTER_CLOSED') throw new ConflictException(error);
    throw new BadRequestException(error);
  }

  @Post('intake-requests/:id/accept')
  async acceptIntake(
    @Param('orgId') orgId: string,
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: unknown,
  ) {
    const { actor, requestId } = await this.access.require(req, orgId, 'intake.decide');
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
    const { actor, requestId } = await this.access.require(req, orgId, 'intake.decide');
    const parsed = validateRejectIntakeInput(body);
    if (!parsed.ok) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Invalid rejection reason', requestId, parsed.fields));
    const result = await this.matters.decideIntake(orgId, id, actor.identityId, actor.membershipId, requestId, 'reject', parsed.value);
    if (!result.ok) this.failure(result.code, result.message, requestId);
    return result.data;
  }

  @Get('matters')
  async listMatters(@Param('orgId') orgId: string, @Req() req: unknown) {
    const { actor } = await this.access.require(req, orgId, 'matter.view');
    return this.matters.list(actor);
  }

  @Get('matters/:id')
  async getMatter(@Param('orgId') orgId: string, @Param('id') id: string, @Req() req: unknown) {
    const { actor, requestId } = await this.access.requireMatter(req, orgId, id, 'matter.view');
    const result = await this.matters.get(id, actor);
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
    const { actor, requestId } = await this.access.requireMatter(req, orgId, id, 'matter.assign', { change: true });
    const parsed = validateAssignLawyerInput(body);
    if (!parsed.ok) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Invalid lawyer assignment', requestId, parsed.fields));
    const result = await this.matters.assignLawyer(orgId, id, parsed.value.membershipId, actor.identityId, requestId);
    if (!result.ok) this.failure(result.code, result.message, requestId);
    return result.data;
  }
}
