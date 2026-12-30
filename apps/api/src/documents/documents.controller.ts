import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Put, Req } from '@nestjs/common';

import { AccessGuard } from '../access/access-guard';
import { readAccess, readArchived, readDocumentChange, readNewDocument, readNewVersion, readUploadRequest } from './documents.dto';
import { DocumentsService } from './documents.service';

@Controller('orgs/:orgId/matters/:matterId/documents')
export class DocumentsController {
  constructor(
    private readonly documents: DocumentsService,
    private readonly access: AccessGuard,
  ) {}

  @Get()
  async list(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.documents.list(access);
  }

  @Post('uploads')
  async startUpload(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.documents.startUpload(access, readUploadRequest(body, access.requestId));
  }

  @Post()
  async create(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.documents.create(access, readNewDocument(body, access.requestId));
  }

  @Patch(':documentId')
  async update(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('documentId') documentId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.documents.update(access, documentId, readDocumentChange(body, access.requestId));
  }

  @Put(':documentId/access')
  async setAccess(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('documentId') documentId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.documents.setAccess(access, documentId, readAccess(body, access.requestId));
  }

  @Post(':documentId/archive')
  @HttpCode(200)
  async setArchived(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('documentId') documentId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.documents.setArchived(access, documentId, readArchived(body, access.requestId));
  }

  @Post(':documentId/versions')
  async addVersion(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('documentId') documentId: string, @Body() body: unknown, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.work', { change: true });
    return this.documents.addVersion(access, documentId, readNewVersion(body, access.requestId));
  }

  @Get(':documentId/versions/:versionId/download')
  @Header('Cache-Control', 'no-store')
  async download(@Param('orgId') orgId: string, @Param('matterId') matterId: string, @Param('documentId') documentId: string, @Param('versionId') versionId: string, @Req() req: unknown) {
    const access = await this.access.requireMatter(req, orgId, matterId, 'matter.view');
    return this.documents.download(access, documentId, versionId);
  }
}
