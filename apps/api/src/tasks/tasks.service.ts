import { Injectable } from '@nestjs/common';
import type { Prisma, TaskPriority, TaskStatus } from '@prisma/client';

import type { MatterRequestAccess } from '../access/access-guard';
import { holdOpenMatter, teamAmong } from '../access/matter-scope';
import { appendAudit, type AuditAction } from '../common/audit/audit-writer';
import { dhakaDate } from '../common/dhaka';
import { personSelect, toPerson, type Person } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';
import { conflict, invalid, missing, recordId } from '../common/problem';
import { MAX_CHECKLIST, type TaskInput } from './tasks.dto';

const taskSelect = {
  id: true, matterId: true, title: true, status: true, priority: true, dueAt: true, completedAt: true, createdAt: true,
  assignee: personSelect,
  creator: personSelect,
  checklist: { select: { id: true, text: true, done: true }, orderBy: [{ position: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.TaskSelect;

export interface TaskView {
  id: string;
  matterId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** The calendar day in Dhaka. */
  dueOn: string;
  completedAt: Date | null;
  createdAt: Date;
  assignee: Person;
  creator: Person;
  checklist: Array<{ id: string; text: string; done: boolean }>;
}

function toView({ dueAt, assignee, creator, ...task }: Prisma.TaskGetPayload<{ select: typeof taskSelect }>): TaskView {
  return { ...task, dueOn: dhakaDate(dueAt), assignee: toPerson(assignee), creator: toPerson(creator) };
}

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ actor, matter }: MatterRequestAccess): Promise<TaskView[]> {
    const rows = await this.prisma.task.findMany({
      where: { organizationId: actor.organizationId, matterId: matter.matterId },
      select: taskSelect,
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toView);
  }

  async create(access: MatterRequestAccess, { checklist, ...input }: TaskInput & { checklist: string[] }): Promise<TaskView> {
    const { actor, matter: { matterId } } = access;
    const { organizationId } = actor;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      await this.requireTeamMember(tx, access, input.assigneeId);
      const { id } = await tx.task.create({
        data: { ...input, organizationId, matterId, creatorId: actor.membershipId },
        select: { id: true },
      });
      if (checklist.length > 0) {
        await tx.checklistItem.createMany({ data: checklist.map((text, position) => ({ organizationId, matterId, taskId: id, position, text })) });
      }
      await this.audit(tx, access, 'task.created', id);
      return this.read(tx, access, id);
    });
  }

  async update(access: MatterRequestAccess, taskId: string, input: TaskInput): Promise<TaskView> {
    return this.change(access, taskId, async (tx, task) => {
      // Someone who has since left the team may keep a task until it is handed over.
      if (input.assigneeId !== task.assigneeId) await this.requireTeamMember(tx, access, input.assigneeId);
      await tx.task.update({ where: { id: task.id }, data: input });
    });
  }

  async setStatus(access: MatterRequestAccess, taskId: string, status: TaskStatus, now = new Date()): Promise<TaskView> {
    return this.change(access, taskId, async (tx, task) => {
      if (task.status === status) return;
      await tx.task.update({ where: { id: task.id }, data: { status, completedAt: status === 'done' ? now : null } });
    });
  }

  async addItem(access: MatterRequestAccess, taskId: string, text: string): Promise<TaskView> {
    const { actor: { organizationId }, matter: { matterId }, requestId } = access;
    return this.change(access, taskId, async (tx, task) => {
      const last = await tx.checklistItem.aggregate({ where: { organizationId, matterId, taskId: task.id }, _max: { position: true }, _count: true });
      if (last._count >= MAX_CHECKLIST) conflict('CHECKLIST_FULL', `A checklist holds up to ${MAX_CHECKLIST} items.`, requestId);
      await tx.checklistItem.create({ data: { organizationId, matterId, taskId: task.id, position: (last._max.position ?? -1) + 1, text } });
    });
  }

  async tickItem(access: MatterRequestAccess, taskId: string, itemId: string, done: boolean): Promise<TaskView> {
    const id = recordId(itemId, 'Checklist item', access.requestId);
    return this.change(access, taskId, async (tx, task) => {
      const { count } = await tx.checklistItem.updateMany({ where: { id, taskId: task.id, organizationId: access.actor.organizationId }, data: { done } });
      if (count === 0) missing('Checklist item', access.requestId);
    });
  }

  /** Every change locks the task, so two people changing it at once cannot mix their changes. */
  private async change(
    access: MatterRequestAccess,
    taskId: string,
    apply: (tx: Prisma.TransactionClient, task: { id: string; status: TaskStatus; assigneeId: string }) => Promise<void>,
  ): Promise<TaskView> {
    const id = recordId(taskId, 'Task', access.requestId);
    const { actor: { organizationId }, matter: { matterId } } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      await tx.$queryRaw`SELECT id FROM task WHERE id = ${id}::uuid AND organization_id = ${organizationId}::uuid FOR UPDATE`;
      const task = await tx.task.findFirst({ where: { id, matterId, organizationId }, select: { id: true, status: true, assigneeId: true } });
      if (!task) return missing('Task', access.requestId);
      await apply(tx, task);
      await this.audit(tx, access, 'task.updated', id);
      return this.read(tx, access, id);
    });
  }

  private async requireTeamMember(tx: Prisma.TransactionClient, { actor, matter, requestId }: MatterRequestAccess, membershipId: string): Promise<void> {
    const team = await teamAmong(tx, actor.organizationId, matter.matterId, [membershipId]);
    if (!team.has(membershipId)) invalid({ assigneeId: 'Choose an active member of the Matter team.' }, requestId);
  }

  private async read(tx: Prisma.TransactionClient, { actor, matter }: MatterRequestAccess, id: string): Promise<TaskView> {
    return toView(await tx.task.findFirstOrThrow({ where: { id, matterId: matter.matterId, organizationId: actor.organizationId }, select: taskSelect }));
  }

  private audit(tx: Prisma.TransactionClient, { actor, requestId }: MatterRequestAccess, action: AuditAction, targetId: string): Promise<void> {
    return appendAudit(tx, { organizationId: actor.organizationId, actorId: actor.identityId, action, targetType: 'task', targetId, requestId });
  }
}
