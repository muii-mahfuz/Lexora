import type { Actor } from '../src/access/access-policy';
import { CalendarController } from '../src/court-dates/calendar.controller';
import { EventsService } from '../src/court-dates/events.service';
import { FirmTasksController } from '../src/tasks/firm-tasks.controller';
import { TasksService } from '../src/tasks/tasks.service';
import { describeWithDatabase, matterWorld, type MatterWorld } from './support/matter-world';

describeWithDatabase('Work across the Matters of a firm', () => {
  let world: MatterWorld;
  let tasks: FirmTasksController;
  let calendar: CalendarController;
  const taskTitles = async (person: Actor) => (await tasks.list(world.orgId, world.as(person))).map((task) => task.title);
  const dateTitles = async (person: Actor, from = '2027-01-14', to = '2027-01-20') => (await calendar.list(world.orgId, { from, to }, world.as(person))).map((event) => event.title);

  beforeAll(async () => {
    world = await matterWorld();
    tasks = new FirmTasksController(new TasksService(world.prisma), world.guard);
    calendar = new CalendarController(new EventsService(world.prisma), world.guard);
    const { prisma, orgId: organizationId, matterId, siblingId, lead } = world;
    const own = { organizationId, creatorId: lead.membershipId };
    const task = (title: string, matter: string, day: number, status: 'todo' | 'in_progress' | 'done' | 'cancelled' = 'todo') =>
      prisma.task.create({ data: { ...own, matterId: matter, assigneeId: lead.membershipId, title, status, dueAt: new Date(Date.UTC(2027, 0, day)) } });
    await task('Later', matterId, 20);
    await task('Sooner', matterId, 10, 'in_progress');
    await task('Elsewhere', siblingId, 15);
    await task('Finished', matterId, 10, 'done');
    await task('Dropped', matterId, 10, 'cancelled');
    const event = (title: string, matter: string, startsAt: string, status: 'scheduled' | 'completed' | 'missed' | 'cancelled' = 'scheduled') =>
      prisma.event.create({ data: { ...own, matterId: matter, kind: 'meeting', title, status, startsAt: new Date(startsAt), responsible: { create: { membership: { connect: { id: lead.membershipId } }, organization: { connect: { id: organizationId } } } } } });
    await event('Night before', matterId, '2027-01-13T17:59:00Z'); // 11:59 pm on the 13th in Dhaka.
    await event('First minute', matterId, '2027-01-13T18:00:00Z');
    await event('Elsewhere', siblingId, '2027-01-15T04:00:00Z', 'missed');
    await event('Last minute', matterId, '2027-01-20T17:59:00Z');
    await event('Next day', matterId, '2027-01-20T18:00:00Z');
    await event('Held before closing', matterId, '2027-01-19T04:00:00Z', 'completed');
    await event('Called off', matterId, '2027-01-16T04:00:00Z', 'cancelled');
  });
  afterAll(() => world.prisma.$disconnect());

  it('lists open tasks by due day, only from Matters the person can open', async () => {
    expect(await taskTitles(world.partner)).toEqual(['Sooner', 'Elsewhere', 'Later']);
    expect(await taskTitles(world.teammate)).toEqual(['Sooner', 'Later']);
    expect(await taskTitles(world.outsider)).toEqual([]);
    expect((await tasks.list(world.orgId, world.as(world.teammate)))[0]).toMatchObject({ dueOn: '2027-01-10', assignee: { name: 'Lina Lead' }, matter: { id: world.matterId, title: 'World Matter' } });
  });

  it('leaves out what a Closed Matter left open, because nobody can change it any more', async () => {
    await world.setState('closed');
    expect(await taskTitles(world.partner)).toEqual(['Elsewhere']);
    expect(await dateTitles(world.partner)).toEqual(['Elsewhere', 'Held before closing']);
    await world.setState('open');
  });

  it('lists court dates of whole days in Dhaka, only from Matters the person can open', async () => {
    expect(await dateTitles(world.partner)).toEqual(['First minute', 'Elsewhere', 'Held before closing', 'Last minute']);
    expect(await dateTitles(world.teammate)).toEqual(['First minute', 'Held before closing', 'Last minute']);
    expect(await dateTitles(world.outsider)).toEqual([]);
    expect((await calendar.list(world.orgId, { from: '2027-01-14', to: '2027-01-14' }, world.as(world.lead)))[0]).toMatchObject({ responsible: [{ name: 'Lina Lead' }], matter: { id: world.matterId } });
  });

  it('refuses days that are not real, are the wrong way round or are too far apart', async () => {
    for (const [from, to] of [['', ''], ['2027-02-30', '2027-03-01'], ['2027-01-14', 'soon'], ['2027-01-14', '2027-01-13'], ['2027-01-01', '2027-12-31']]) {
      await expect(calendar.list(world.orgId, { from, to }, world.as(world.partner))).rejects.toMatchObject({ status: 400 });
    }
    await expect(calendar.list(world.orgId, { from: ['2027-01-14'], to: '2027-01-15' }, world.as(world.partner))).rejects.toMatchObject({ status: 400 });
  });

  it('is closed to people without Matters and to other firms', async () => {
    for (const [actor, status] of [[null, 401], [world.admin, 403], [world.stranger, 403]] as const) {
      await expect(tasks.list(world.orgId, world.as(actor))).rejects.toMatchObject({ status });
      await expect(calendar.list(world.orgId, { from: '2027-01-14', to: '2027-01-15' }, world.as(actor))).rejects.toMatchObject({ status });
    }
  });
});
