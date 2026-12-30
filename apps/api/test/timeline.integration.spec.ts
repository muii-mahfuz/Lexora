import type { Actor } from '../src/access/access-policy';
import { TimelineController } from '../src/timeline/timeline.controller';
import { TimelineService } from '../src/timeline/timeline.service';
import { describeWithDatabase, expectShutOut, matterWorld, type MatterWorld } from './support/matter-world';

describeWithDatabase('The timeline of a Matter', () => {
  let world: MatterWorld;
  let timeline: TimelineController;
  const day = (n: number) => new Date(Date.UTC(2027, 0, n, 6));
  const read = (person: Actor) => timeline.list(world.orgId, world.matterId, world.as(person));

  beforeAll(async () => {
    world = await matterWorld();
    timeline = new TimelineController(new TimelineService(world.prisma), world.guard);
    const { prisma, orgId: organizationId, matterId, lead, teammate } = world;
    const own = { organizationId, matterId, creatorId: lead.membershipId };
    await prisma.matter.update({ where: { id: matterId }, data: { createdAt: day(1) } });
    await prisma.matter.update({ where: { id: world.siblingId }, data: { createdAt: day(1) } });
    const { id: caseId } = await prisma.case.create({ data: { ...own, title: 'A v. B', court: 'Dhaka', caseNumber: '1', createdAt: day(2) } });
    await prisma.event.create({ data: { ...own, caseId, kind: 'hearing', title: 'First hearing', startsAt: new Date(Date.UTC(2026, 0, 5)), status: 'completed', createdAt: day(3) } });
    await prisma.event.create({ data: { ...own, kind: 'meeting', title: 'Ahead of time', startsAt: new Date(Date.UTC(2099, 0, 5)), status: 'completed', createdAt: day(4) } });
    await prisma.task.create({ data: { ...own, assigneeId: lead.membershipId, title: 'Done task', dueAt: day(9), status: 'done', completedAt: day(6), createdAt: day(5) } });
    // Reopened, so its old completion time does not count.
    await prisma.task.create({ data: { ...own, assigneeId: lead.membershipId, title: 'Reopened task', dueAt: day(9), status: 'todo', completedAt: day(6), createdAt: day(5) } });
    for (const [name, restricted] of [['Open deed', false], ['Secret deed', true]] as const) {
      await prisma.document.create({ data: { ...own, name, restricted, category: 'evidence', createdAt: day(7), archivedAt: day(9), versions: { create: [1, 2].map((number) => ({
        number, size: 1, mime: 'application/pdf', fileKey: `timeline/${matterId}/${name}/${number}`, createdAt: day(6 + number), uploadedBy: { connect: { id: teammate.membershipId } }, organization: { connect: { id: organizationId } },
      })) } } });
    }
    await prisma.comment.create({ data: { organizationId, matterId, authorId: teammate.membershipId, body: `Long\n\n${'আ'.repeat(300)}`, createdAt: day(10) } });
    await prisma.comment.create({ data: { organizationId, matterId: world.siblingId, authorId: lead.membershipId, body: 'Elsewhere' } });
  });
  afterAll(() => world.prisma.$disconnect());

  it('tells what happened, newest first, from the work itself', async () => {
    const entries = await read(world.lead);
    expect(entries.map(({ kind, title, by }) => [kind, title.slice(0, 22), by])).toEqual([
      ['note_added', `Long ${'আ'.repeat(17)}`, 'Tomal Teammate'],
      ['document_archived', expect.stringContaining('deed'), null], ['document_archived', expect.stringContaining('deed'), null],
      ['version_added', expect.stringContaining('deed, version'), 'Tomal Teammate'], ['version_added', expect.stringContaining('deed, version'), 'Tomal Teammate'],
      ['document_added', expect.stringContaining('deed'), 'Tomal Teammate'], ['document_added', expect.stringContaining('deed'), 'Tomal Teammate'],
      ['task_done', 'Done task', null],
      ['task_added', expect.stringContaining('task'), 'Lina Lead'], ['task_added', expect.stringContaining('task'), 'Lina Lead'],
      ['event_added', 'Ahead of time', 'Lina Lead'],
      ['event_added', 'First hearing', 'Lina Lead'],
      ['case_added', 'A v. B', 'Lina Lead'],
      ['matter_opened', 'World Matter', null],
      ['event_completed', 'First hearing', null],
    ]);
    expect(entries[0]!.title).toMatch(/^Long আ+…$/u);
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
  });

  it('never names a restricted document to a person who may not open it', async () => {
    expect(JSON.stringify(await read(world.teammate))).not.toContain('Secret');
    for (const person of [world.lead, world.partner]) expect(JSON.stringify(await read(person))).toContain('Secret');
  });

  it('keeps everyone else out', async () => {
    await expectShutOut(world, (req) => timeline.list(world.orgId, world.matterId, req));
  });
});
