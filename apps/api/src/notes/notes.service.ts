import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { MatterRequestAccess } from '../access/access-guard';
import { holdOpenMatter, matterReaders } from '../access/matter-scope';
import { personSelect, toPerson, type Person } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';
import { invalid } from '../common/problem';
import { notify } from '../notifications/notify';
import type { NoteInput } from './notes.dto';

const noteSelect = { id: true, matterId: true, body: true, createdAt: true, author: personSelect, task: { select: { id: true, title: true } }, mentions: { select: { membership: personSelect } } } satisfies Prisma.CommentSelect;

export interface NoteView {
  id: string;
  matterId: string;
  body: string;
  createdAt: Date;
  author: Person;
  /** Set when the note was written on a task. */
  task: { id: string; title: string } | null;
  /** Who is named in the text with an @. */
  mentions: Person[];
}

const toView = ({ author, mentions, ...note }: Prisma.CommentGetPayload<{ select: typeof noteSelect }>): NoteView => ({ ...note, author: toPerson(author), mentions: mentions.map((row) => toPerson(row.membership)) });

/** Internal notes. They are never shown to a client, and a saved note is never changed. */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first, with the notes on tasks among them. */
  async list({ actor: { organizationId }, matter: { matterId } }: MatterRequestAccess): Promise<NoteView[]> {
    const rows = await this.prisma.comment.findMany({ where: { organizationId, matterId }, select: noteSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
    return rows.map(toView);
  }

  /** Who can be mentioned: everyone who can open the Matter, except the writer. */
  async people({ actor, matter }: MatterRequestAccess): Promise<Person[]> {
    return (await matterReaders(this.prisma, actor.organizationId, matter.matterId)).filter((person) => person.id !== actor.membershipId);
  }

  async create(access: MatterRequestAccess, { body, taskId, mentionIds }: NoteInput): Promise<NoteView> {
    const { actor: { organizationId, membershipId }, matter: { matterId }, requestId } = access;
    return this.prisma.$transaction(async (tx) => {
      await holdOpenMatter(tx, access);
      if (taskId && !await tx.task.findFirst({ where: { id: taskId, matterId, organizationId }, select: { id: true } })) {
        invalid({ taskId: 'Choose a task from this Matter.' }, requestId);
      }
      if (mentionIds.length > 0) {
        const readers = new Set((await matterReaders(tx, organizationId, matterId)).map((person) => person.id));
        if (mentionIds.some((id) => !readers.has(id))) invalid({ mentionIds: 'You can only mention people who can open this Matter.' }, requestId);
      }
      const { id } = await tx.comment.create({ data: { body, taskId, matterId, organizationId, authorId: membershipId }, select: { id: true } });
      await tx.commentMention.createMany({ data: mentionIds.map((person) => ({ organizationId, commentId: id, membershipId: person })) });
      await notify(tx, { organizationId, matterId, by: membershipId, to: mentionIds, type: 'mentioned', target: 'comment', targetId: id });
      return toView(await tx.comment.findFirstOrThrow({ where: { id, organizationId }, select: noteSelect }));
    });
  }
}
