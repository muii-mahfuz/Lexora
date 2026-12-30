import { Body, Controller, Get, HttpCode, Param, Patch, Post, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { readEventChange, readEventStatus, readNewEvent } from './court-dates.dto';
import { EventsService } from './events.service';

@Controller('orgs/:orgId/matters/:matterId/events')
export class EventsController {
  constructor(
    private readonly events: EventsService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.events.list(access);
  }

  @Post()
  async create(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.events.create(access, readNewEvent(body, access.requestId));
  }

  @Patch(':eventId')
  async update(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('eventId') eventId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.events.update(access, eventId, readEventChange(body, access.requestId));
  }

  @Post(':eventId/status')
  @HttpCode(200)
  async setStatus(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('eventId') eventId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.events.setStatus(access, eventId, readEventStatus(body, access.requestId));
  }
}
