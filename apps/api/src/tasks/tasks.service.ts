import { Injectable } from '@nestjs/common';
import type { Prisma, TaskPriority, TaskStatus } from '@prisma/client';

import type { MatterRequestAccess } from '../access/access-guard';
import type { Actor } from '../access/access-policy';
import { auditWork, holdOpenMatter, teamAmong, visibleMatters } from '../access/matter-scope';
import { dhakaDate } from '../common/dhaka';
import { matterNameSelect, personSelect, toPerson, type MatterName, type Person } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';
import { conflict, invalid, missing, recordId } from '../common/problem';
import { notify } from '../notifications/notify';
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

function toView({ dueAt, completedAt, assignee, creator, ...task }: Prisma.TaskGetPayload<{ select: typeof taskSelect }>): TaskView {
  return { ...task, completedAt: task.status === 'done' ? completedAt : null, dueOn: dhakaDate(dueAt), assignee: toPerson(assignee), creator: toPerson(creator) };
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

  /** Open tasks of every Matter this person can open. A Closed Matter has no work left to do. */
  async listOpen(actor: Actor): Promise<Array<TaskView & { matter: MatterName }>> {
    const rows = await this.prisma.task.findMany({
      where: { organizationId: actor.organizationId, status: { in: ['todo', 'in_progress'] }, matter: { ...visibleMatters(actor), state: { not: 'closed' } } },
      select: { ...taskSelect, matter: matterNameSelect },
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(({ matter, ...task }) => ({ ...toView(task), matter }));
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
      await auditWork(tx, access, 'task.created', 'task', id);
      await this.tellAssignee(tx, access, id, input.assigneeId);
      return this.read(tx, access, id);
    });
  }

  async update(access: MatterRequestAccess, taskId: string, input: TaskInput): Promise<TaskView> {
    return this.change(access, taskId, async (tx, task) => {
      // Someone who has since left the team may keep a task until it is handed over.
      const handedOver = input.assigneeId !== task.assigneeId;
      if (handedOver) await this.requireTeamMember(tx, access, input.assigneeId);
      await tx.task.update({ where: { id: task.id }, data: input });
      if (handedOver) await this.tellAssignee(tx, access, task.id, input.assigneeId);
    });
  }

  async setStatus(access: MatterRequestAccess, taskId: string, { status, undo }: { status: TaskStatus; undo: boolean }, now = new Date()): Promise<TaskView> {
    return this.change(access, taskId, async (tx, task) => {
      if (task.status === status) return;
      // A reopened task keeps its old time in the table, for an undo. It counts only while the task is done.
      const completedAt = status === 'done' && !(undo && task.completedAt) ? now : undefined;
      await tx.task.update({ where: { id: task.id }, data: { status, completedAt } });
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

  private tellAssignee(tx: Prisma.TransactionClient, { actor, matter }: MatterRequestAccess, taskId: string, assigneeId: string): Promise<void> {
    return notify(tx, { organizationId: actor.organizationId, matterId: matter.matterId, by: actor.membershipId, to: [assigneeId], type: 'task_assigned', target: 'task', targetId: taskId });
  }

  /** Every change locks the task, so two people changing it at once cannot mix their changes. */
  private async change(
    access: MatterRequestAccess,
    taskId: string,
    apply: (tx: Prisma.TransactionClient, task: { id: string; status: TaskStatus; assigneeId: string; completedAt: Date | null }) => Promise<void>,
  ): Promise<TaskView> {
    const id = recordId(taskId, 'Task', access.requestId);
    const { actor: { organizationId }, matter: { matterId } } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      await tx.$queryRaw`SELECT id FROM task WHERE id = ${id}::uuid AND organization_id = ${organizationId}::uuid FOR UPDATE`;
      const task = await tx.task.findFirst({ where: { id, matterId, organizationId }, select: { id: true, status: true, assigneeId: true, completedAt: true } });
      if (!task) return missing('Task', access.requestId);
      await apply(tx, task);
      await auditWork(tx, access, 'task.updated', 'task', id);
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
}
