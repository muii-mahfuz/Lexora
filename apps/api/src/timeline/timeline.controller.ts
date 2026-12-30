import { Controller, Get, Param, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { TimelineService } from './timeline.service';

@Controller('orgs/:orgId/matters/:matterId/timeline')
export class TimelineController {
  constructor(
    private readonly timeline: TimelineService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.timeline.list(access);
  }
}
