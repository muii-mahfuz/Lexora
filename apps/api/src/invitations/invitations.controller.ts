import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, Post, Query, Req } from '@nestjs/common';
import type { ApiError, Role } from '@lexora/shared';
import { randomUUID } from 'node:crypto';

import { isUuid } from '../common/uuid';
import { SessionService } from '../auth/session.service';
import { readSessionCookie, hasTrustedOrigin, type HeaderRequest } from '../auth/browser-security';
import { REQUEST_CONTEXT_RESOLVER } from '../clients-intake/clients-intake.controller';
import type { RequestContextResolver } from '../clients-intake/clients-intake.controller';
import { InvitationFlowError, InvitationsService } from './invitations.service';
import { LocalInvitationDelivery } from './invitation-delivery';

function apiError(code: string, message: string, requestId: string): ApiError { return { code, message, requestId }; }
function roleValue(value: unknown): value is Role { return typeof value === 'string' && ['organization_admin', 'managing_partner', 'lawyer', 'intake_officer', 'finance_officer', 'client'].includes(value); }
function bodyRecord(value: unknown): Record<string, unknown> | null { return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null; }

@Controller()
export class InvitationsController {
  constructor(
    private readonly service: InvitationsService,
    @Inject(REQUEST_CONTEXT_RESOLVER) private readonly resolver: RequestContextResolver,
    private readonly sessions: SessionService,
    private readonly delivery: LocalInvitationDelivery,
  ) {}

  private async context(req: unknown, orgId: string) { return this.resolver.resolve(req, orgId); }
  private failure(error: unknown, requestId: string): never {
    if (error instanceof InvitationFlowError) throw new BadRequestException(apiError(error.code, error.message, requestId));
    throw error;
  }

  @Post('orgs/:orgId/invitations')
  @HttpCode(201)
  async create(@Param('orgId') orgId: string, @Body() body: unknown, @Req() req: unknown) {
    const context = await this.context(req, orgId);
    const requestId = context.requestId ?? randomUUID();
    const value = bodyRecord(body);
    if (!value || typeof value.email !== 'string' || !roleValue(value.role)) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Enter an email and a valid staff role.', requestId));
    try { return await this.service.create(orgId, context.actor, context.sessionIdentityId, requestId, { email: value.email, role: value.role }); }
    catch (error) { return this.failure(error, requestId); }
  }

  @Get('orgs/:orgId/invitations')
  list(@Param('orgId') orgId: string, @Req() req: unknown) {
    return this.context(req, orgId).then((context) => this.service.list(orgId, context.actor, context.sessionIdentityId, context.requestId ?? randomUUID()));
  }

  @Post('orgs/:orgId/invitations/:id/revoke')
  @HttpCode(204)
  async revoke(@Param('orgId') orgId: string, @Param('id') id: string, @Req() req: unknown): Promise<void> {
    const context = await this.context(req, orgId);
    return this.service.revoke(orgId, id, context.actor, context.sessionIdentityId, context.requestId ?? randomUUID());
  }

  @Post('orgs/:orgId/invitations/:id/resend')
  async resend(@Param('orgId') orgId: string, @Param('id') id: string, @Req() req: unknown) {
    const context = await this.context(req, orgId);
    return this.service.resend(orgId, id, context.actor, context.sessionIdentityId, context.requestId ?? randomUUID());
  }

  @Post('orgs/:orgId/invitations/:id/owner')
  @HttpCode(204)
  async transferOwner(@Param('orgId') orgId: string, @Param('id') id: string, @Body() body: unknown, @Req() req: unknown): Promise<void> {
    const context = await this.context(req, orgId);
    const requestId = context.requestId ?? randomUUID();
    const value = bodyRecord(body);
    if (!value || !isUuid(value.ownerMembershipId)) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Choose an invitation owner.', requestId));
    return this.service.transferOwner(orgId, id, value.ownerMembershipId, context.actor, context.sessionIdentityId, requestId);
  }

  @Post('orgs/:orgId/invitations/:id/role')
  async changeRole(@Param('orgId') orgId: string, @Param('id') id: string, @Body() body: unknown, @Req() req: unknown) {
    const context = await this.context(req, orgId);
    const requestId = context.requestId ?? randomUUID();
    const value = bodyRecord(body);
    if (!value || !roleValue(value.role)) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Choose a valid staff role.', requestId));
    try { return await this.service.changeRole(orgId, id, value.role, context.actor, context.sessionIdentityId, requestId); }
    catch (error) { return this.failure(error, requestId); }
  }

  @Post('orgs/:orgId/invitations/:id/decision')
  async decide(@Param('orgId') orgId: string, @Param('id') id: string, @Body() body: unknown, @Req() req: unknown) {
    const context = await this.context(req, orgId);
    const requestId = context.requestId ?? randomUUID();
    const value = bodyRecord(body);
    if (!value || (value.decision !== 'approve' && value.decision !== 'reject') || (value.reason !== undefined && typeof value.reason !== 'string')) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Choose approve or reject and provide a reason when rejecting.', requestId));
    try { return await this.service.decide(orgId, id, context.actor, context.sessionIdentityId, requestId, value.decision, typeof value.reason === 'string' ? value.reason : ''); }
    catch (error) { return this.failure(error, requestId); }
  }

  @Get('orgs/:orgId/members')
  async members(@Param('orgId') orgId: string, @Query('state') state: string | undefined, @Query('role') role: Role | undefined, @Req() req: unknown) {
    const context = await this.context(req, orgId);
    try { return await this.service.members(orgId, context.actor, context.sessionIdentityId, context.requestId ?? randomUUID(), state, role); }
    catch (error) { return this.failure(error, context.requestId ?? randomUUID()); }
  }

  @Post('orgs/:orgId/members/:id/suspend')
  @HttpCode(204)
  async suspend(@Param('orgId') orgId: string, @Param('id') id: string, @Req() req: unknown): Promise<void> {
    const context = await this.context(req, orgId);
    return this.service.transitionMember(orgId, id, context.actor, context.sessionIdentityId, context.requestId ?? randomUUID(), 'suspend');
  }

  @Post('orgs/:orgId/members/:id/reactivate')
  @HttpCode(204)
  async reactivate(@Param('orgId') orgId: string, @Param('id') id: string, @Req() req: unknown): Promise<void> {
    const context = await this.context(req, orgId);
    return this.service.transitionMember(orgId, id, context.actor, context.sessionIdentityId, context.requestId ?? randomUUID(), 'reactivate');
  }

  @Get('auth/invitations/preview')
  async preview(@Query('token') token: string | undefined, @Req() req: unknown) {
    const requestId = randomUUID();
    if (!token || token.length > 100) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Invitation token is required.', requestId));
    const identityId = await this.sessions.authenticate(readSessionCookie(req as HeaderRequest));
    try { return await this.service.preview(token, identityId, requestId); }
    catch (error) { return this.failure(error, requestId); }
  }

  @Post('auth/invitations/accept')
  @HttpCode(200)
  async accept(@Body() body: unknown, @Req() req: unknown) {
    const requestId = randomUUID();
    if (!hasTrustedOrigin(req as HeaderRequest)) throw new ForbiddenException(apiError('ORIGIN_NOT_ALLOWED', 'This browser origin is not allowed.', requestId));
    const value = bodyRecord(body);
    if (!value || typeof value.token !== 'string' || typeof value.fullName !== 'string' || typeof value.phone !== 'string' || (value.password !== undefined && typeof value.password !== 'string')) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Complete the required profile fields.', requestId));
    const identityId = await this.sessions.authenticate(readSessionCookie(req as HeaderRequest));
    try { return await this.service.accept({ token: value.token, fullName: value.fullName, phone: value.phone, password: value.password as string | undefined }, identityId, requestId); }
    catch (error) { return this.failure(error, requestId); }
  }

  @Get('dev/inbox/invitations')
  async inbox(@Query('email') email: string | undefined) {
    const requestId = randomUUID();
    if (process.env.NODE_ENV === 'production') throw new NotFoundException(apiError('NOT_FOUND', 'Not found.', requestId));
    if (!email) throw new BadRequestException(apiError('VALIDATION_ERROR', 'Email is required.', requestId));
    return this.delivery.listFor(email);
  }
}
