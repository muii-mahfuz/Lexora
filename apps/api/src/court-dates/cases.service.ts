import { Injectable } from '@nestjs/common';
import type { CaseStatus, Prisma } from '@prisma/client';

import type { MatterRequestAccess } from '../access/access-guard';
import { auditWork, holdOpenMatter } from '../access/matter-scope';
import { PrismaService } from '../common/prisma/prisma.service';
import { missing, recordId } from '../common/problem';
import type { CaseInput } from './court-dates.dto';

const caseSelect = { id: true, matterId: true, title: true, court: true, caseNumber: true, status: true, createdAt: true } satisfies Prisma.CaseSelect;
export type CaseView = Prisma.CaseGetPayload<{ select: typeof caseSelect }>;

@Injectable()
export class CasesService {
  constructor(private readonly prisma: PrismaService) {}

  list({ actor: { organizationId }, matter: { matterId } }: MatterRequestAccess): Promise<CaseView[]> {
    return this.prisma.case.findMany({ where: { organizationId, matterId }, select: caseSelect, orderBy: [{ status: 'asc' }, { createdAt: 'asc' }] });
  }

  create(access: MatterRequestAccess, input: CaseInput): Promise<CaseView> {
    const { actor: { organizationId, membershipId }, matter: { matterId } } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      const created = await tx.case.create({ data: { ...input, organizationId, matterId, creatorId: membershipId }, select: caseSelect });
      await auditWork(tx, access, 'case.created', 'case', created.id);
      return created;
    });
  }

  update(access: MatterRequestAccess, caseId: string, input: CaseInput & { status: CaseStatus }): Promise<CaseView> {
    const id = recordId(caseId, 'Case', access.requestId);
    const { actor: { organizationId }, matter: { matterId } } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      const { count } = await tx.case.updateMany({ where: { id, matterId, organizationId }, data: input });
      if (count === 0) missing('Case', access.requestId);
      await auditWork(tx, access, 'case.updated', 'case', id);
      return tx.case.findFirstOrThrow({ where: { id, matterId, organizationId }, select: caseSelect });
    });
  }
}
