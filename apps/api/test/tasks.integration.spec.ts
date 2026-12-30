import { randomUUID } from 'node:crypto';

import { TasksController } from '../src/tasks/tasks.controller';
import { TasksService } from '../src/tasks/tasks.service';
import { describeWithDatabase, expectShutOut, matterWorld, type MatterWorld } from './support/matter-world';

describeWithDatabase('Tasks on a Matter', () => {
  let world: MatterWorld;
  let tasks: TasksController;

  const valid = (over: Record<string, unknown> = {}) => ({ title: 'File the reply', assigneeId: world.teammate.membershipId, dueOn: '2027-01-14', priority: 'high', ...over });
  const add = (over: Record<string, unknown> = {}, by = world.lead) => tasks.create(world.orgId, world.matterId, valid(over), world.as(by));

  beforeAll(async () => {
    world = await matterWorld();
    tasks = new TasksController(new TasksService(world.prisma), world.guard);
  });
  afterEach(() => world.setState('open'));
  afterAll(() => world.prisma.$disconnect());

  it('adds a task with its checklist in order, and lists it by due date', async () => {
    const later = await add({ title: 'Later task', dueOn: '2027-03-01' });
    const created = await add({ checklist: ['Draft', 'Review', 'File'] });
    expect(created).toMatchObject({
      title: 'File the reply', status: 'todo', priority: 'high', dueOn: '2027-01-14', completedAt: null,
      assignee: { name: 'Tomal Teammate' }, creator: { name: 'Lina Lead' },
      checklist: [{ text: 'Draft', done: false }, { text: 'Review', done: false }, { text: 'File', done: false }],
    });
    const listed = (await tasks.list(world.orgId, world.matterId, world.as(world.teammate))).map((task) => task.id);
    expect(listed.indexOf(created.id)).toBeLessThan(listed.indexOf(later.id));
    expect(await world.prisma.auditLog.count({ where: { action: 'task.created', targetId: created.id, actorId: world.lead.identityId } })).toBe(1);
  });

  it('shows no task of another Matter', async () => {
    const { id } = await add();
    const others = await tasks.list(world.orgId, world.siblingId, world.as(world.partner));
    expect(others).toEqual([]);
    await expect(tasks.setStatus(world.orgId, world.siblingId, id, { status: 'done' }, world.as(world.partner))).rejects.toMatchObject({ status: 404 });
  });

  it('gives a task only to an active member of the Matter team', async () => {
    for (const person of [world.outsider, world.partner, world.stranger]) {
      await expect(add({ assigneeId: person.membershipId })).rejects.toMatchObject({ status: 400, response: { fields: { assigneeId: expect.any(String) as string } } });
    }
    await world.prisma.membership.update({ where: { id: world.teammate.membershipId }, data: { state: 'suspended' } });
    try { await expect(add()).rejects.toMatchObject({ status: 400 }); }
    finally { await world.prisma.membership.update({ where: { id: world.teammate.membershipId }, data: { state: 'active' } }); }
  });

  it('names every field that is wrong', async () => {
    await expect(add({ title: ' ', assigneeId: 'x', dueOn: '2027-02-30', priority: 'now', checklist: [''] }))
      .rejects.toMatchObject({ status: 400, response: { code: 'VALIDATION_ERROR', fields: { title: expect.any(String) as string, assigneeId: expect.any(String) as string, dueOn: expect.any(String) as string, priority: expect.any(String) as string, checklist: expect.any(String) as string } } });
  });

  it('edits, finishes and reopens a task', async () => {
    const { id } = await add();
    const req = world.as(world.teammate);
    expect(await tasks.update(world.orgId, world.matterId, id, valid({ title: 'File the rejoinder', assigneeId: world.lead.membershipId, dueOn: '2027-02-01', priority: 'urgent' }), req))
      .toMatchObject({ title: 'File the rejoinder', dueOn: '2027-02-01', priority: 'urgent', assignee: { name: 'Lina Lead' } });
    expect((await tasks.setStatus(world.orgId, world.matterId, id, { status: 'done' }, req)).completedAt).toBeInstanceOf(Date);
    expect(await tasks.setStatus(world.orgId, world.matterId, id, { status: 'todo' }, req)).toMatchObject({ status: 'todo', completedAt: null });
    const at = new Date('2026-12-01T05:00:00Z');
    await world.prisma.task.update({ where: { id }, data: { status: 'done', completedAt: at } });
    await tasks.setStatus(world.orgId, world.matterId, id, { status: 'todo' }, req);
    expect((await tasks.setStatus(world.orgId, world.matterId, id, { status: 'done', undo: true }, req)).completedAt).toEqual(at);
    await tasks.setStatus(world.orgId, world.matterId, id, { status: 'todo' }, req);
    expect((await tasks.setStatus(world.orgId, world.matterId, id, { status: 'done' }, req)).completedAt).not.toEqual(at);
    await expect(tasks.setStatus(world.orgId, world.matterId, id, { status: 'open' }, req)).rejects.toMatchObject({ status: 400 });
  });

  it('adds and ticks checklist items, and keeps all of them when two people add at once', async () => {
    const { id } = await add({ checklist: ['First'] });
    await Promise.all(['a', 'b', 'c'].map((text) => tasks.addItem(world.orgId, world.matterId, id, { text }, world.as(world.lead))));
    const [task] = (await tasks.list(world.orgId, world.matterId, world.as(world.lead))).filter((row) => row.id === id);
    expect(task!.checklist.map((item) => item.text).sort()).toEqual(['First', 'a', 'b', 'c']);
    expect(task!.checklist[0]!.text).toBe('First');
    const ticked = await tasks.tickItem(world.orgId, world.matterId, id, task!.checklist[0]!.id, { done: true }, world.as(world.teammate));
    expect(ticked.checklist.map((item) => item.done)).toEqual([true, false, false, false]);
    const other = await add();
    await expect(tasks.tickItem(world.orgId, world.matterId, other.id, task!.checklist[0]!.id, { done: true }, world.as(world.lead))).rejects.toMatchObject({ status: 404 });
  });

  it('keeps everyone else out', async () => {
    const { id, checklist } = await add({ checklist: ['Secret'] });
    await expectShutOut(world, (req) => tasks.list(world.orgId, world.matterId, req as never));
    await expectShutOut(world, (req) => tasks.create(world.orgId, world.matterId, valid(), req));
    await expectShutOut(world, (req) => tasks.update(world.orgId, world.matterId, id, valid(), req));
    await expectShutOut(world, (req) => tasks.setStatus(world.orgId, world.matterId, id, { status: 'done' }, req));
    await expectShutOut(world, (req) => tasks.addItem(world.orgId, world.matterId, id, { text: 'x' }, req));
    await expectShutOut(world, (req) => tasks.tickItem(world.orgId, world.matterId, id, checklist[0]!.id, { done: true }, req));
  });

  it('allows work On Hold, and only reading once Closed', async () => {
    const { id } = await add();
    await world.setState('on_hold');
    await expect(add()).resolves.toBeDefined();
    await world.setState('closed');
    const closed = { status: 409, response: { code: 'MATTER_CLOSED' } };
    await expect(add()).rejects.toMatchObject(closed);
    await expect(tasks.setStatus(world.orgId, world.matterId, id, { status: 'done' }, world.as(world.partner))).rejects.toMatchObject(closed);
    await expect(tasks.list(world.orgId, world.matterId, world.as(world.lead))).resolves.not.toHaveLength(0);
  });

  it('answers 404 for a missing or malformed task', async () => {
    for (const id of [randomUUID(), 'abc']) {
      await expect(tasks.setStatus(world.orgId, world.matterId, id, { status: 'done' }, world.as(world.lead))).rejects.toMatchObject({ status: 404 });
    }
  });
});
