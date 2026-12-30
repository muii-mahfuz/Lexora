import { Injectable } from '@nestjs/common';
import type { EventKind, EventStatus, NotificationType, Prisma } from '@prisma/client';

import type { MatterRequestAccess } from '../access/access-guard';
import type { Actor } from '../access/access-policy';
import { auditWork, holdOpenMatter, teamAmong, visibleMatters } from '../access/matter-scope';
import { matterNameSelect, personSelect, toPerson, type MatterName, type Person } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';
import { invalid, missing, recordId } from '../common/problem';
import { notify } from '../notifications/notify';
import type { EventInput } from './court-dates.dto';

const eventSelect = {
  id: true, matterId: true, kind: true, title: true, startsAt: true, status: true, createdAt: true,
  case: { select: { id: true, title: true, court: true, caseNumber: true } },
  creator: personSelect,
  responsible: { where: { removedAt: null }, select: { membership: personSelect }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.EventSelect;

export interface EventView {
  id: string;
  matterId: string;
  kind: EventKind;
  title: string;
  startsAt: Date;
  status: EventStatus;
  createdAt: Date;
  case: { id: string; title: string; court: string; caseNumber: string } | null;
  creator: Person;
  responsible: Person[];
}

interface HeldEvent {
  id: string;
  kind: EventKind;
  title: string;
  startsAt: Date;
  status: EventStatus;
  caseId: string | null;
  responsible: Array<{ membershipId: string; removedAt: Date | null }>;
}

function toView({ creator, responsible, ...event }: Prisma.EventGetPayload<{ select: typeof eventSelect }>): EventView {
  return { ...event, creator: toPerson(creator), responsible: responsible.map((row) => toPerson(row.membership)) };
}

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ actor: { organizationId }, matter: { matterId } }: MatterRequestAccess): Promise<EventView[]> {
    const rows = await this.prisma.event.findMany({ where: { organizationId, matterId }, select: eventSelect, orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }] });
    return rows.map(toView);
  }

  /** Dates between two moments in every Matter this person can open, without the cancelled ones and those a Closed Matter left open. */
  async listBetween(actor: Actor, { from, to }: { from: Date; to: Date }): Promise<Array<EventView & { matter: MatterName }>> {
    const rows = await this.prisma.event.findMany({
      where: { organizationId: actor.organizationId, startsAt: { gte: from, lte: to }, status: { not: 'cancelled' }, matter: visibleMatters(actor), NOT: { status: 'scheduled', matter: { state: 'closed' } } },
      select: { ...eventSelect, matter: matterNameSelect },
      orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(({ matter, ...event }) => ({ ...toView(event), matter }));
  }

  async create(access: MatterRequestAccess, { responsibleIds, ...input }: EventInput & { kind: EventKind }): Promise<EventView> {
    const { actor: { organizationId, membershipId }, matter: { matterId } } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      await this.checkCase(tx, access, input.kind, input.caseId);
      await this.checkTeam(tx, access, responsibleIds);
      const { id } = await tx.event.create({ data: { ...input, organizationId, matterId, creatorId: membershipId }, select: { id: true } });
      await tx.eventResponsible.createMany({ data: responsibleIds.map((person) => ({ organizationId, eventId: id, membershipId: person })) });
      await auditWork(tx, access, 'event.created', 'event', id);
      await this.tell(tx, access, id, 'event_assigned', responsibleIds);
      return this.read(tx, access, id);
    });
  }

  async update(access: MatterRequestAccess, eventId: string, { responsibleIds, ...input }: EventInput): Promise<EventView> {
    const { organizationId } = access.actor;
    return this.change(access, eventId, async (tx, event) => {
      // A closed case, or a person who left the team, may stay where it already was.
      if (input.caseId !== event.caseId || input.caseId === null) await this.checkCase(tx, access, event.kind, input.caseId);
      const current = new Set(event.responsible.filter((row) => !row.removedAt).map((row) => row.membershipId));
      const added = responsibleIds.filter((id) => !current.has(id));
      await this.checkTeam(tx, access, added);
      await tx.event.update({ where: { id: event.id }, data: input });
      await tx.eventResponsible.updateMany({ where: { organizationId, eventId: event.id, removedAt: null, membershipId: { notIn: responsibleIds } }, data: { removedAt: new Date() } });
      await tx.eventResponsible.updateMany({ where: { organizationId, eventId: event.id, membershipId: { in: added } }, data: { removedAt: null } });
      const known = new Set(event.responsible.map((row) => row.membershipId));
      await tx.eventResponsible.createMany({ data: added.filter((id) => !known.has(id)).map((membershipId) => ({ organizationId, eventId: event.id, membershipId })) });
      await this.tell(tx, access, event.id, 'event_assigned', added);
      const changed = input.title !== event.title || input.caseId !== event.caseId || input.startsAt.getTime() !== event.startsAt.getTime();
      if (changed) await this.tell(tx, access, event.id, 'event_changed', responsibleIds.filter((id) => current.has(id)));
    });
  }

  async setStatus(access: MatterRequestAccess, eventId: string, status: EventStatus): Promise<EventView> {
    return this.change(access, eventId, async (tx, event) => {
      if (event.status === status) return;
      await tx.event.update({ where: { id: event.id }, data: { status } });
      await this.tell(tx, access, event.id, 'event_changed', event.responsible.filter((row) => !row.removedAt).map((row) => row.membershipId));
    });
  }

  private tell(tx: Prisma.TransactionClient, { actor, matter }: MatterRequestAccess, eventId: string, type: NotificationType, to: string[]): Promise<void> {
    return notify(tx, { organizationId: actor.organizationId, matterId: matter.matterId, by: actor.membershipId, to, type, target: 'event', targetId: eventId });
  }

  /** Every change locks the event, so two people changing it at once cannot mix their changes. */
  private async change(access: MatterRequestAccess, eventId: string, apply: (tx: Prisma.TransactionClient, event: HeldEvent) => Promise<void>): Promise<EventView> {
    const id = recordId(eventId, 'Court date', access.requestId);
    const { actor: { organizationId }, matter: { matterId } } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${id}::uuid AND organization_id = ${organizationId}::uuid FOR UPDATE`;
      const event = await tx.event.findFirst({
        where: { id, matterId, organizationId },
        select: { id: true, kind: true, title: true, startsAt: true, status: true, caseId: true, responsible: { select: { membershipId: true, removedAt: true } } },
      });
      if (!event) return missing('Court date', access.requestId);
      await apply(tx, event);
      await auditWork(tx, access, 'event.updated', 'event', id);
      return this.read(tx, access, id);
    });
  }

  private async checkCase(tx: Prisma.TransactionClient, { actor, matter, requestId }: MatterRequestAccess, kind: EventKind, caseId: string | null): Promise<void> {
    if (caseId === null) {
      if (kind === 'hearing') invalid({ caseId: 'A hearing needs a case. Choose one, or add it first.' }, requestId);
      return;
    }
    const found = await tx.case.findFirst({ where: { id: caseId, matterId: matter.matterId, organizationId: actor.organizationId }, select: { status: true } });
    if (!found) invalid({ caseId: 'Choose a case from this Matter.' }, requestId);
    if (found.status === 'closed') invalid({ caseId: 'This case is closed. Reopen it, or choose another.' }, requestId);
  }

  private async checkTeam(tx: Prisma.TransactionClient, { actor, matter, requestId }: MatterRequestAccess, ids: string[]): Promise<void> {
    const team = await teamAmong(tx, actor.organizationId, matter.matterId, ids);
    if (ids.some((id) => !team.has(id))) invalid({ responsibleIds: 'Choose active members of the Matter team.' }, requestId);
  }

  private async read(tx: Prisma.TransactionClient, { actor, matter }: MatterRequestAccess, id: string): Promise<EventView> {
    return toView(await tx.event.findFirstOrThrow({ where: { id, matterId: matter.matterId, organizationId: actor.organizationId }, select: eventSelect }));
  }
}
