import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '../common/prisma/prisma.service';
import { appendAudit } from '../common/audit/audit-writer';
import type {
  CreateClientInput,
  CreateIntakeRequestInput,
  RecordConflictResultInput,
} from './clients-intake.dto';
import {
  ConflictMatch,
  findSameFirmConflictMatches,
} from './conflict-matcher';
import { canTransitionIntakeState, IntakeState } from './intake-state';
import { normalizeEnglishName } from './name-normalizer';

export type ServiceErrorCode =
  | 'NOT_FOUND'
  | 'INVALID_STATE'
  | 'CLIENT_NOT_FOUND';

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ServiceErrorCode; message: string };

@Injectable()
export class ClientsIntakeService {
  constructor(private readonly prisma: PrismaService) {}

  async createClient(
    organizationId: string,
    input: CreateClientInput,
    actorIdentityId: string | null = null,
    requestId = 'system',
  ) {
    const client = await this.prisma.$transaction(async (tx) => {
      const created = await tx.client.create({
        data: {
          organizationId,
          type: input.type,
          name: input.name,
          nameNormalized: normalizeEnglishName(input.name),
          email: input.email ?? null,
          phone: input.phone ?? null,
          address: input.address ?? null,
          status: 'prospective',
        },
        select: {
          id: true,
          organizationId: true,
          type: true,
          name: true,
          email: true,
          phone: true,
          address: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      await appendAudit(tx, {
        organizationId,
        actorId: actorIdentityId,
        action: 'client.created',
        targetType: 'client',
        targetId: created.id,
        requestId,
      });
      return created;
    });
    return { ok: true as const, data: client };
  }

  async listClients(organizationId: string) {
    const clients = await this.prisma.client.findMany({
      where: { organizationId },
      select: {
        id: true,
        organizationId: true,
        type: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { ok: true as const, data: clients };
  }

  async getClientById(organizationId: string, clientId: string) {
    const client = await this.prisma.client.findFirst({
      where: { id: clientId, organizationId },
      select: {
        id: true,
        organizationId: true,
        type: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!client) {
      return {
        ok: false as const,
        code: 'NOT_FOUND' as const,
        message: 'Client not found',
      };
    }
    return { ok: true as const, data: client };
  }

  async createIntakeRequest(
    organizationId: string,
    actorMembershipId: string,
    input: CreateIntakeRequestInput,
    actorIdentityId: string | null = null,
    requestId = 'system',
  ) {
    const request = await this.prisma.$transaction(async (tx) => {
      const client = await tx.client.findFirst({
        where: { id: input.clientId, organizationId },
        select: { id: true },
      });
      if (!client) return null;

      const created = await tx.intakeRequest.create({
        data: {
          organizationId,
          clientId: input.clientId,
          applicantName: input.applicantName,
          applicantEmail: input.applicantEmail,
          applicantPhone: input.applicantPhone ?? null,
          summary: input.summary,
          source: 'staff',
          state: 'submitted',
          submittedById: actorMembershipId,
          parties: {
            create: input.parties.map((party) => ({
              name: party.name,
              nameNormalized: normalizeEnglishName(party.name),
              kind: party.kind,
            })),
          },
        },
        select: {
          id: true,
          organizationId: true,
          clientId: true,
          applicantName: true,
          applicantEmail: true,
          applicantPhone: true,
          summary: true,
          source: true,
          state: true,
          submittedById: true,
          conflictResult: true,
          conflictNotes: true,
          checkedById: true,
          checkedAt: true,
          createdAt: true,
          updatedAt: true,
          parties: {
            select: {
              id: true,
              name: true,
              kind: true,
            },
          },
        },
      });
      await appendAudit(tx, {
        organizationId,
        actorId: actorIdentityId,
        action: 'intake.created',
        targetType: 'intake_request',
        targetId: created.id,
        requestId,
      });
      return created;
    });

    if (!request) {
      return {
        ok: false as const,
        code: 'CLIENT_NOT_FOUND' as const,
        message: 'Client not found in this organization',
      };
    }

    return { ok: true as const, data: request };
  }

  async listIntakeRequests(organizationId: string, state?: IntakeState) {
    const requests = await this.prisma.intakeRequest.findMany({
      where: {
        organizationId,
        ...(state ? { state } : {}),
      },
      select: {
        id: true,
        organizationId: true,
        clientId: true,
        applicantName: true,
        state: true,
        conflictResult: true,
        checkedAt: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { ok: true as const, data: requests };
  }

  async getIntakeRequestById(organizationId: string, intakeRequestId: string) {
    const request = await this.prisma.intakeRequest.findFirst({
      where: { id: intakeRequestId, organizationId },
      select: {
        id: true,
        organizationId: true,
        clientId: true,
        applicantName: true,
        applicantEmail: true,
        applicantPhone: true,
        summary: true,
        source: true,
        state: true,
        submittedById: true,
        conflictResult: true,
        conflictNotes: true,
        checkedById: true,
        checkedAt: true,
        decidedById: true,
        decidedAt: true,
        decisionReason: true,
        createdAt: true,
        updatedAt: true,
        parties: {
          select: {
            id: true,
            name: true,
            kind: true,
          },
        },
      },
    });
    if (!request) {
      return {
        ok: false as const,
        code: 'NOT_FOUND' as const,
        message: 'Intake request not found',
      };
    }
    return { ok: true as const, data: request };
  }

  private async findMatches(
    tx: Prisma.TransactionClient,
    organizationId: string,
    intakeRequestId: string,
    request: { applicantName: string; client: { name: string } | null; parties: Array<{ name: string }> },
  ): Promise<ConflictMatch[]> {
    const queryNames = [
      request.applicantName,
      ...(request.client ? [request.client.name] : []),
      ...request.parties.map((p) => p.name),
    ];
    const normalizedNames = Array.from(
      new Set(queryNames.map(normalizeEnglishName).filter((n) => n.length > 0)),
    );

    const [clients, parties] = await Promise.all([
      normalizedNames.length > 0
        ? tx.client.findMany({
            where: {
              organizationId,
              nameNormalized: { in: normalizedNames },
            },
            select: {
              id: true,
              organizationId: true,
              name: true,
              nameNormalized: true,
            },
          })
        : [],
      normalizedNames.length > 0
        ? tx.party.findMany({
            where: {
              organizationId,
              nameNormalized: { in: normalizedNames },
              NOT: { intakeRequestId },
            },
            select: {
              id: true,
              organizationId: true,
              name: true,
              nameNormalized: true,
              kind: true,
              intakeRequestId: true,
              matterId: true,
              matter: { select: { number: true } },
            },
          })
        : [],
    ]);

    return findSameFirmConflictMatches(
      organizationId,
      queryNames,
      clients,
      parties,
      intakeRequestId,
    );
  }

  /** Read-only: the names that match now, so a decision can be made with them in view. */
  async listConflictMatches(
    organizationId: string,
    intakeRequestId: string,
  ): Promise<ServiceResult<{ intakeRequestId: string; state: IntakeState; matches: ConflictMatch[] }>> {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.intakeRequest.findFirst({
        where: { id: intakeRequestId, organizationId },
        select: { state: true, applicantName: true, client: { select: { name: true } }, parties: { select: { name: true } } },
      });
      if (!request) {
        return { ok: false as const, code: 'NOT_FOUND' as const, message: 'Intake request not found' };
      }
      const matches = await this.findMatches(tx, organizationId, intakeRequestId, request);
      return { ok: true as const, data: { intakeRequestId, state: request.state, matches } };
    });
  }

  async runConflictCheck(
    organizationId: string,
    intakeRequestId: string,
    actorIdentityId: string | null = null,
    requestId = 'system',
  ): Promise<ServiceResult<{ intakeRequestId: string; state: IntakeState; matches: ConflictMatch[] }>> {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.intakeRequest.findFirst({
        where: { id: intakeRequestId, organizationId },
        select: {
          id: true,
          state: true,
          applicantName: true,
          client: { select: { name: true } },
          parties: { select: { name: true, nameNormalized: true } },
        },
      });

      if (!request) {
        return {
          ok: false as const,
          code: 'NOT_FOUND' as const,
          message: 'Intake request not found',
        };
      }

      if (
        request.state !== 'submitted' &&
        request.state !== 'conflict_check'
      ) {
        return {
          ok: false as const,
          code: 'INVALID_STATE' as const,
          message: `Cannot run conflict check when request is ${request.state}`,
        };
      }

      const matches = await this.findMatches(tx, organizationId, intakeRequestId, request);

      let nextState = request.state;
      if (
        request.state === 'submitted' &&
        canTransitionIntakeState('submitted', 'conflict_check')
      ) {
        const changed = await tx.intakeRequest.updateMany({
          where: {
            id: intakeRequestId,
            organizationId,
            state: 'submitted',
          },
          data: { state: 'conflict_check' },
        });
        if (changed.count !== 1) {
          return {
            ok: false as const,
            code: 'INVALID_STATE' as const,
            message: 'Conflict check could not start due to a concurrent state change',
          };
        }
        nextState = 'conflict_check';
        await appendAudit(tx, {
          organizationId,
          actorId: actorIdentityId,
          action: 'intake.conflict_check_started',
          targetType: 'intake_request',
          targetId: intakeRequestId,
          requestId,
        });
      }

      return {
        ok: true as const,
        data: {
          intakeRequestId,
          state: nextState,
          matches,
        },
      };
    });
  }

  async recordConflictResult(
    organizationId: string,
    actorIdentityId: string,
    actorMembershipId: string,
    intakeRequestId: string,
    input: RecordConflictResultInput,
    requestId: string,
    now: Date = new Date(),
  ) {
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.intakeRequest.findFirst({
        where: { id: intakeRequestId, organizationId },
        select: {
          id: true,
          clientId: true,
          state: true,
        },
      });

      if (!request) {
        return {
          ok: false as const,
          code: 'NOT_FOUND' as const,
          message: 'Intake request not found',
        };
      }

      if (!request.clientId) {
        return {
          ok: false as const,
          code: 'CLIENT_NOT_FOUND' as const,
          message: 'A client must be linked before recording a conflict result',
        };
      }

      if (!canTransitionIntakeState(request.state, 'awaiting_approval')) {
        return {
          ok: false as const,
          code: 'INVALID_STATE' as const,
          message: `Cannot record conflict result when request is ${request.state}`,
        };
      }

      const updated = await tx.intakeRequest.updateMany({
        where: {
          id: intakeRequestId,
          organizationId,
          state: 'conflict_check',
        },
        data: {
          state: 'awaiting_approval',
          conflictResult: input.result,
          conflictNotes: input.notes,
          checkedById: actorMembershipId,
          checkedAt: now,
        },
      });

      if (updated.count !== 1) {
        return {
          ok: false as const,
          code: 'INVALID_STATE' as const,
          message: 'Conflict result could not be recorded due to a concurrent state change',
        };
      }

      await appendAudit(tx, {
        organizationId,
        actorId: actorIdentityId,
        action: 'intake.conflict_result_recorded',
        targetType: 'intake_request',
        targetId: intakeRequestId,
        requestId,
        conflictResult: input.result,
        checkedByMembershipId: actorMembershipId,
        at: now,
      });

      return {
        ok: true as const,
        data: {
          id: intakeRequestId,
          organizationId,
          clientId: request.clientId,
          state: 'awaiting_approval' as const,
          conflictResult: input.result,
          conflictNotes: input.notes,
          checkedById: actorMembershipId,
          checkedAt: now,
        },
      };
    });
  }
}

