import { Controller, Get, Param, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { TasksService } from './tasks.service';

/** Work across every Matter this person can open. */
@Controller('orgs/:orgId/tasks')
export class FirmTasksController {
  constructor(
    private readonly tasks: TasksService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Req() req: unknown) {
    const { actor } = await this.access.require(req, orgId, 'matter.view');
    return this.tasks.listOpen(actor);
  }
}
