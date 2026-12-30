import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { readNote } from './notes.dto';
import { NotesService } from './notes.service';

@Controller('orgs/:orgId/matters/:matterId/notes')
export class NotesController {
  constructor(
    private readonly notes: NotesService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.notes.list(access);
  }

  @Get('people')
  async people(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.notes.people(access);
  }

  @Post()
  async create(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.notes.create(access, readNote(body, access.requestId));
  }
}
