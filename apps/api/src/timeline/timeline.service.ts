import { Injectable } from '@nestjs/common';

import type { MatterRequestAccess } from '../access/access-guard';
import { openDocuments } from '../access/matter-scope';
import { personSelect, toPerson } from '../common/person';
import { PrismaService } from '../common/prisma/prisma.service';

const EXCERPT = 200;

export type TimelineKind =
  | 'matter_opened' | 'case_added'
  | 'task_added' | 'task_done'
  | 'event_added' | 'event_completed' | 'event_missed'
  | 'document_added' | 'version_added' | 'document_archived'
  | 'note_added';

export interface TimelineEntry {
  /** Unique in the timeline: one record can have several entries. */
  id: string;
  kind: TimelineKind;
  at: Date;
  /** Null where the record does not say who did it. */
  by: string | null;
  title: string;
  /** The record it opens. */
  targetId: string;
  /** For a court date, when it is. */
  startsAt: Date | null;
}

type Row = Omit<TimelineEntry, 'id' | 'by' | 'startsAt'> & { key?: string; person?: Parameters<typeof toPerson>[0]; startsAt?: Date };

/** The history of a Matter, built from the work itself and never from the audit log. */
@Injectable()
export class TimelineService {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first. A restricted document is left out for people who may not open it. */
  async list(access: MatterRequestAccess, now = new Date()): Promise<TimelineEntry[]> {
    const { actor: { organizationId }, matter: { matterId } } = access;
    const where = { organizationId, matterId };
    const [matter, cases, tasks, events, documents, notes] = await Promise.all([
      this.prisma.matter.findFirstOrThrow({ where: { id: matterId, organizationId }, select: { title: true, createdAt: true } }),
      this.prisma.case.findMany({ where, select: { id: true, title: true, createdAt: true, creator: personSelect } }),
      this.prisma.task.findMany({ where, select: { id: true, title: true, status: true, completedAt: true, createdAt: true, creator: personSelect } }),
      this.prisma.event.findMany({ where, select: { id: true, title: true, status: true, startsAt: true, createdAt: true, creator: personSelect } }),
      this.prisma.document.findMany({
        where: openDocuments(access),
        select: { id: true, name: true, archivedAt: true, versions: { select: { id: true, number: true, createdAt: true, uploadedBy: personSelect } } },
      }),
      this.prisma.comment.findMany({ where, select: { id: true, body: true, createdAt: true, author: personSelect } }),
    ]);

    const rows: Row[] = [{ kind: 'matter_opened', at: matter.createdAt, title: matter.title, targetId: matterId }];
    for (const { id, title, createdAt, creator } of cases) rows.push({ kind: 'case_added', at: createdAt, person: creator, title, targetId: id });
    for (const { id, title, status, completedAt, createdAt, creator } of tasks) {
      rows.push({ kind: 'task_added', at: createdAt, person: creator, title, targetId: id });
      if (status === 'done' && completedAt) rows.push({ kind: 'task_done', at: completedAt, title, targetId: id });
    }
    for (const { id, title, status, startsAt, createdAt, creator } of events) {
      rows.push({ kind: 'event_added', at: createdAt, person: creator, title, targetId: id, startsAt });
      if ((status === 'completed' || status === 'missed') && startsAt <= now) rows.push({ kind: `event_${status}`, at: startsAt, title, targetId: id, startsAt });
    }
    for (const { id, name, archivedAt, versions } of documents) {
      for (const version of versions) {
        rows.push({ kind: version.number === 1 ? 'document_added' : 'version_added', key: version.id, at: version.createdAt, person: version.uploadedBy, title: version.number === 1 ? name : `${name}, version ${version.number}`, targetId: id });
      }
      if (archivedAt) rows.push({ kind: 'document_archived', at: archivedAt, title: name, targetId: id });
    }
    for (const { id, body, createdAt, author } of notes) rows.push({ kind: 'note_added', at: createdAt, person: author, title: excerpt(body), targetId: id });

    return rows
      .map(({ key, person, startsAt = null, ...row }) => ({ ...row, id: `${row.kind}-${key ?? row.targetId}`, by: person ? toPerson(person).name : null, startsAt }))
      .sort((a, b) => b.at.getTime() - a.at.getTime() || b.id.localeCompare(a.id));
  }
}

/** The start of a note, cut between characters and never inside one. */
function excerpt(body: string): string {
  const letters = [...body.replace(/\s+/gu, ' ')];
  return letters.length > EXCERPT ? `${letters.slice(0, EXCERPT).join('').trimEnd()}…` : letters.join('');
}
