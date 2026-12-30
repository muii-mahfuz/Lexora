import { randomUUID } from 'node:crypto';

import type { Actor } from '../src/access/access-policy';
import { EventsController } from '../src/court-dates/events.controller';
import { EventsService } from '../src/court-dates/events.service';
import { MattersController } from '../src/matters/matters.controller';
import { MattersService } from '../src/matters/matters.service';
import { NotesController } from '../src/notes/notes.controller';
import { NotesService } from '../src/notes/notes.service';
import { NotificationsController } from '../src/notifications/notifications.controller';
import { NotificationsService } from '../src/notifications/notifications.service';
import { TasksController } from '../src/tasks/tasks.controller';
import { TasksService } from '../src/tasks/tasks.service';
import { describeWithDatabase, matterWorld, type MatterWorld } from './support/matter-world';

describeWithDatabase('Notifications and mentions', () => {
  let world: MatterWorld;
  let notifications: NotificationsController;
  let tasks: TasksController;
  let events: EventsController;
  let notes: NotesController;
  let matters: MattersController;

  beforeEach(async () => {
    world = await matterWorld();
    notifications = new NotificationsController(new NotificationsService(world.prisma), world.guard);
    tasks = new TasksController(new TasksService(world.prisma), world.guard);
    events = new EventsController(new EventsService(world.prisma), world.guard);
    notes = new NotesController(new NotesService(world.prisma), world.guard);
    matters = new MattersController(new MattersService(world.prisma), world.guard);
  });
  afterEach(() => world.prisma.$disconnect());

  const inbox = (person: Actor) => notifications.list(world.orgId, world.as(person));
  const types = async (person: Actor) => (await inbox(person)).items.map((item) => item.type);
  const task = (assignee: Actor, title = 'Draft the reply') => ({ title, assigneeId: assignee.membershipId, dueOn: '2027-01-14', priority: 'high' });
  const meeting = (people: Actor[], over: Record<string, unknown> = {}) => ({ kind: 'meeting', title: 'Call the client', caseId: null, date: '2027-01-14', time: '10:30', responsibleIds: people.map((person) => person.membershipId), ...over });
  const leaveTeam = (person: Actor) => world.prisma.matterMember.updateMany({ where: { matterId: world.matterId, membershipId: person.membershipId }, data: { removedAt: new Date() } });

  it('tells a person about a task given to them, but not about one they take themselves', async () => {
    const { orgId, matterId } = world;
    const created = await tasks.create(orgId, matterId, task(world.teammate), world.as(world.lead));
    expect(await inbox(world.teammate)).toMatchObject({ unread: 1, items: [{ type: 'task_assigned', read: false, matter: { id: matterId, title: 'World Matter' }, target: { type: 'task', id: created.id, title: 'Draft the reply' } }] });
    await tasks.create(orgId, matterId, task(world.lead), world.as(world.lead));
    expect(await inbox(world.lead)).toEqual({ unread: 0, items: [] });
    await tasks.update(orgId, matterId, created.id, task(world.teammate, 'Draft it again'), world.as(world.lead));
    expect((await inbox(world.teammate)).items).toHaveLength(1);
    await tasks.update(orgId, matterId, created.id, task(world.lead), world.as(world.teammate));
    expect(await types(world.lead)).toEqual(['task_assigned']);
  });

  it('tells the people responsible for a court date when it is given to them and when it changes', async () => {
    const { orgId, matterId } = world;
    const { id } = await events.create(orgId, matterId, meeting([world.lead, world.teammate]), world.as(world.lead));
    expect(await types(world.teammate)).toEqual(['event_assigned']);
    await events.update(orgId, matterId, id, meeting([world.lead, world.teammate]), world.as(world.lead));
    expect(await types(world.teammate)).toEqual(['event_assigned']);
    await events.update(orgId, matterId, id, meeting([world.lead, world.teammate], { time: '15:00' }), world.as(world.lead));
    await events.setStatus(orgId, matterId, id, { status: 'cancelled' }, world.as(world.lead));
    expect(await inbox(world.teammate)).toMatchObject({ unread: 2, items: [
      { type: 'event_changed', target: { title: 'Call the client', event: { kind: 'meeting', status: 'cancelled', startsAt: new Date('2027-01-14T09:00:00Z') } } },
      { type: 'event_assigned' },
    ] });
    expect(await types(world.lead)).toEqual([]);
  });

  it('tells a person who joins a Matter', async () => {
    expect((await inbox(world.outsider)).items).toEqual([]);
    await matters.assignLawyer(world.orgId, world.matterId, { membershipId: world.outsider.membershipId }, world.as(world.partner));
    expect(await inbox(world.outsider)).toMatchObject({ unread: 1, items: [{ type: 'matter_assigned', target: { type: 'matter', title: null } }] });
  });

  it('mentions only people who can open the Matter', async () => {
    const { orgId, matterId } = world;
    const mention = (people: Actor[]) => notes.create(orgId, matterId, { body: '@Tomal Teammate please check', mentionIds: people.map((person) => person.membershipId) }, world.as(world.lead));
    expect((await notes.people(orgId, matterId, world.as(world.lead))).map((person) => person.name)).toEqual(['Pia Partner', 'Tomal Teammate']);
    for (const person of [world.outsider, world.admin, world.stranger]) {
      await expect(mention([person])).rejects.toMatchObject({ status: 400, response: { fields: { mentionIds: expect.any(String) as string } } });
      await expect(mention([world.teammate, person])).rejects.toMatchObject({ status: 400 });
    }
    expect(await types(world.teammate)).toEqual([]);
    const note = await mention([world.teammate, world.partner]);
    expect(note.mentions.map((person) => person.name).sort()).toEqual(['Pia Partner', 'Tomal Teammate']);
    const { items } = await inbox(world.teammate);
    expect(items).toMatchObject([{ type: 'mentioned', target: { type: 'comment', id: note.id, by: 'Lina Lead' } }]);
    expect(JSON.stringify(items)).not.toContain('please check');
    expect(await types(world.partner)).toEqual(['mentioned']);
  });

  it('reveals nothing after access to the Matter is lost', async () => {
    const { orgId, matterId } = world;
    await tasks.create(orgId, matterId, task(world.teammate), world.as(world.lead));
    const { items: [item] } = await inbox(world.teammate);
    await leaveTeam(world.teammate);
    expect(await inbox(world.teammate)).toEqual({ unread: 0, items: [] });
    await expect(notifications.markRead(orgId, item!.id, world.as(world.teammate))).rejects.toMatchObject({ status: 404 });
  });

  it('is read and marked by its own person only', async () => {
    const { orgId, matterId } = world;
    for (const title of ['First', 'Second', 'Third']) await tasks.create(orgId, matterId, task(world.teammate, title), world.as(world.lead));
    const { items } = await inbox(world.teammate);
    for (const person of [world.lead, world.partner]) await expect(notifications.markRead(orgId, items[0]!.id, world.as(person))).rejects.toMatchObject({ status: 404 });
    for (const id of [randomUUID(), 'abc']) await expect(notifications.markRead(orgId, id, world.as(world.teammate))).rejects.toMatchObject({ status: 404 });
    await notifications.markAllRead(orgId, { seenAt: items[0]!.createdAt.toISOString() }, world.as(world.lead));
    expect((await inbox(world.teammate)).unread).toBe(3);
    expect(await notifications.markRead(orgId, items[2]!.id, world.as(world.teammate))).toMatchObject({ unread: 2 });
    // The newest one arrived after the reader looked, so it stays unread.
    expect(await notifications.markAllRead(orgId, { seenAt: items[1]!.createdAt.toISOString() }, world.as(world.teammate))).toMatchObject({ unread: 1, items: [{ read: false }, { read: true }, { read: true }] });
    await expect(notifications.markAllRead(orgId, {}, world.as(world.teammate))).rejects.toMatchObject({ status: 400 });
  });

  it('is closed to people without Matters and to other firms', async () => {
    for (const [actor, status] of [[null, 401], [world.admin, 403], [world.stranger, 403]] as const) {
      await expect(notifications.list(world.orgId, world.as(actor))).rejects.toMatchObject({ status });
      await expect(notifications.markRead(world.orgId, randomUUID(), world.as(actor))).rejects.toMatchObject({ status });
      await expect(notifications.markAllRead(world.orgId, { seenAt: new Date().toISOString() }, world.as(actor))).rejects.toMatchObject({ status });
    }
  });
});
