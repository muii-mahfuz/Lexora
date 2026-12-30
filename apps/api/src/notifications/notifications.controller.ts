import { Body, Controller, Get, HttpCode, Param, Post, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { Input } from '../common/input';
import { NotificationsService } from './notifications.service';

/** Notifications are about Matters, so they are for people who can have Matters. */
@Controller('orgs/:orgId/notifications')
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Req() req: unknown) {
    const { actor } = await this.access.require(req, orgId, 'matter.view');
    return this.notifications.list(actor);
  }

  @Post('read-all')
  @HttpCode(200)
  async markAllRead(@Param('orgId') orgId: string, @Body() body: unknown, @Req() req: unknown) {
    const { actor, requestId } = await this.access.require(req, orgId, 'matter.view');
    const input = new Input(body);
    const raw = input.raw('seenAt');
    const seenAt = new Date(typeof raw === 'string' ? raw : NaN);
    if (Number.isNaN(seenAt.getTime())) input.fail('seenAt', 'Say which notification was seen last.', null);
    input.check(requestId);
    await this.notifications.markAllRead(actor, seenAt);
    return this.notifications.list(actor);
  }

  @Post(':notificationId/read')
  @HttpCode(200)
  async markRead(@Param('orgId') orgId: string, @Param('notificationId') notificationId: string, @Req() req: unknown) {
    const { actor, requestId } = await this.access.require(req, orgId, 'matter.view');
    await this.notifications.markRead(actor, notificationId, requestId);
    return this.notifications.list(actor);
  }
}
