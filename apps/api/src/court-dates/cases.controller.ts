import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { CasesService } from './cases.service';
import { readCaseChange, readNewCase } from './court-dates.dto';

@Controller('orgs/:orgId/matters/:matterId/cases')
export class CasesController {
  constructor(
    private readonly cases: CasesService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.cases.list(access);
  }

  @Post()
  async create(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.cases.create(access, readNewCase(body, access.requestId));
  }

  @Patch(':caseId')
  async update(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('caseId') caseId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.cases.update(access, caseId, readCaseChange(body, access.requestId));
  }
}
