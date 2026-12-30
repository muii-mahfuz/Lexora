import { Controller, Get, Param, Query, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { readDays } from './court-dates.dto';
import { EventsService } from './events.service';

/** Court dates across every Matter this person can open. */
@Controller('orgs/:orgId/events')
export class CalendarController {
  constructor(
    private readonly events: EventsService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Query() query: unknown, @Req() req: unknown) {
    const { actor, requestId } = await this.access.require(req, orgId, 'matter.view');
    return this.events.listBetween(actor, readDays(query, requestId));
  }
}
