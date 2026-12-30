import { Controller, Get, Param, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { DashboardService } from './dashboard.service';

@Controller('orgs/:orgId/dashboard')
export class DashboardController {
  constructor(
    private readonly dashboard: DashboardService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async getOverview(@Param('orgId') organizationId: string, @Req() request: unknown) {
    const { actor } = await this.access.require(request, organizationId, 'dashboard.view');
    return this.dashboard.getOverview(organizationId, actor);
  }
}
