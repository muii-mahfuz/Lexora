import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { MatterRequestAccess } from '../access/access-guard';
import { holdOpenMatter } from '../access/matter-scope';
import { personSelect, toPerson, type Person } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';
import { invalid } from '../common/problem';
import type { NoteInput } from './notes.dto';

const noteSelect = { id: true, matterId: true, body: true, createdAt: true, author: personSelect, task: { select: { id: true, title: true } } } satisfies Prisma.CommentSelect;

export interface NoteView {
  id: string;
  matterId: string;
  body: string;
  createdAt: Date;
  author: Person;
  /** Set when the note was written on a task. */
  task: { id: string; title: string } | null;
}

const toView = ({ author, ...note }: Prisma.CommentGetPayload<{ select: typeof noteSelect }>): NoteView => ({ ...note, author: toPerson(author) });

/** Internal notes. They are never shown to a client, and a saved note is never changed. */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first, with the notes on tasks among them. */
  async list({ actor: { organizationId }, matter: { matterId } }: MatterRequestAccess): Promise<NoteView[]> {
    const rows = await this.prisma.comment.findMany({ where: { organizationId, matterId }, select: noteSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
    return rows.map(toView);
  }

  async create(access: MatterRequestAccess, { body, taskId }: NoteInput): Promise<NoteView> {
    const { actor: { organizationId, membershipId }, matter: { matterId }, requestId } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      if (taskId && !await tx.task.findFirst({ where: { id: taskId, matterId, organizationId }, select: { id: true } })) {
        invalid({ taskId: 'Choose a task from this Matter.' }, requestId);
      }
      return toView(await tx.comment.create({ data: { body, taskId, matterId, organizationId, authorId: membershipId }, select: noteSelect }));
    });
  }
}
