import { Injectable } from '@nestjs/common';
import type { EventKind, EventStatus, NotificationTarget, NotificationType, Prisma } from '@prisma/client';

import type { Actor } from '../access/access-policy';
import { visibleMatters } from '../access/matter-scope';
import { personSelect, toPerson } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';
import { missing, recordId } from '../common/problem';

const NEWEST = 50;

export interface NotificationView {
  id: string;
  type: NotificationType;
  read: boolean;
  createdAt: Date;
  matter: { id: string; number: string; title: string };
  /** What it is about, as it is now. */
  target: { type: NotificationTarget; id: string; title: string | null; by: string | null; event: { kind: EventKind; status: EventStatus; startsAt: Date } | null };
}

/** One person's own notifications, only about Matters they can open at this moment. */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: Actor): Promise<{ unread: number; items: NotificationView[] }> {
    const { organizationId } = actor;
    const where = this.own(actor);
    const [unread, rows] = await Promise.all([
      this.prisma.notification.count({ where: { ...where, readAt: null } }),
      this.prisma.notification.findMany({
        where,
        select: { id: true, type: true, targetType: true, targetId: true, readAt: true, createdAt: true, matter: { select: { id: true, number: true, title: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: NEWEST,
      }),
    ]);
    // Within the same Matter, so a target can never name something from another one.
    const targets = (type: NotificationTarget) => {
      const own = rows.filter((row) => row.targetType === type);
      return { organizationId, id: { in: own.map((row) => row.targetId) }, matterId: { in: own.map((row) => row.matter.id) } };
    };
    const [tasks, events, notes] = await Promise.all([
      this.prisma.task.findMany({ where: targets('task'), select: { id: true, title: true } }),
      this.prisma.event.findMany({ where: targets('event'), select: { id: true, title: true, kind: true, status: true, startsAt: true } }),
      this.prisma.comment.findMany({ where: targets('comment'), select: { id: true, author: personSelect, task: { select: { title: true } } } }),
    ]);
    const items = rows.map(({ readAt, targetType, targetId, ...row }): NotificationView => {
      const event = targetType === 'event' ? events.find(({ id }) => id === targetId) : undefined;
      const note = targetType === 'comment' ? notes.find(({ id }) => id === targetId) : undefined;
      const task = targetType === 'task' ? tasks.find(({ id }) => id === targetId) : note?.task;
      return {
        ...row, read: readAt !== null,
        target: {
          type: targetType, id: targetId, title: task?.title ?? event?.title ?? null, by: note ? toPerson(note.author).name : null,
          event: event ? { kind: event.kind, status: event.status, startsAt: event.startsAt } : null,
        },
      };
    });
    return { unread, items };
  }

  async markRead(actor: Actor, notificationId: string, requestId: string): Promise<void> {
    const id = recordId(notificationId, 'Notification', requestId);
    const found = await this.prisma.notification.findFirst({ where: { ...this.own(actor), id }, select: { readAt: true } });
    if (!found) missing('Notification', requestId);
    if (!found.readAt) await this.prisma.notification.updateMany({ where: { ...this.own(actor), id, readAt: null }, data: { readAt: new Date() } });
  }

  /** Up to the newest one the reader has seen, so news that arrives meanwhile stays unread. */
  async markAllRead(actor: Actor, seenAt: Date): Promise<void> {
    await this.prisma.notification.updateMany({ where: { ...this.own(actor), readAt: null, createdAt: { lte: seenAt } }, data: { readAt: new Date() } });
  }

  private own(actor: Actor): Prisma.NotificationWhereInput {
    return { organizationId: actor.organizationId, membershipId: actor.membershipId, matter: visibleMatters(actor) };
  }
}
