import { Body, Controller, Get, HttpCode, Param, Patch, Post, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { readChecklistDone, readChecklistText, readNewTask, readTaskChange, readTaskStatus } from './tasks.dto';
import { TasksService } from './tasks.service';

@Controller('orgs/:orgId/matters/:matterId/tasks')
export class TasksController {
  constructor(
    private readonly tasks: TasksService,
    private readonly access: AccessGuard,
  ) {}

  private work(req: unknown, orgId: string, matterId: string) {
    return this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
  }

  @Get()
  async list(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.tasks.list(access);
  }

  @Post()
  async create(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.work(req, orgId, matterId);
    return this.tasks.create(access, readNewTask(body, access.requestId));
  }

  @Patch(':taskId')
  async update(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('taskId') taskId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.work(req, orgId, matterId);
    return this.tasks.update(access, taskId, readTaskChange(body, access.requestId));
  }

  @Post(':taskId/status')
  @HttpCode(200)
  async setStatus(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('taskId') taskId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.work(req, orgId, matterId);
    return this.tasks.setStatus(access, taskId, readTaskStatus(body, access.requestId));
  }

  @Post(':taskId/checklist')
  async addItem(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('taskId') taskId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.work(req, orgId, matterId);
    return this.tasks.addItem(access, taskId, readChecklistText(body, access.requestId));
  }

  @Patch(':taskId/checklist/:itemId')
  async tickItem(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('taskId') taskId: string, @Param('itemId') itemId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.work(req, orgId, matterId);
    return this.tasks.tickItem(access, taskId, itemId, readChecklistDone(body, access.requestId));
  }
}
