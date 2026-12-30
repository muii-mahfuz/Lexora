import { randomUUID } from 'node:crypto';

import { CasesController } from '../src/court-dates/cases.controller';
import { CasesService } from '../src/court-dates/cases.service';
import { EventsController } from '../src/court-dates/events.controller';
import { EventsService } from '../src/court-dates/events.service';
import { describeWithDatabase, expectShutOut, matterWorld, type MatterWorld } from './support/matter-world';

describeWithDatabase('Cases, hearings, meetings and deadlines', () => {
  let world: MatterWorld;
  let cases: CasesController;
  let events: EventsController;
  let caseId: string;

  const aCase = (over: Record<string, unknown> = {}) => ({ title: 'World v. Example', court: 'Dhaka District Judge Court', caseNumber: 'TS 12/2027', ...over });
  const hearing = (over: Record<string, unknown> = {}) => ({ kind: 'hearing', title: 'First hearing', caseId, date: '2027-01-14', time: '10:30', responsibleIds: [world.lead.membershipId], ...over });
  const add = (over: Record<string, unknown> = {}) => events.create(world.orgId, world.matterId, hearing(over), world.as(world.lead));
  const field = (name: string) => ({ status: 400, response: { fields: { [name]: expect.any(String) as string } } });

  beforeAll(async () => {
    world = await matterWorld();
    cases = new CasesController(new CasesService(world.prisma), world.guard);
    events = new EventsController(new EventsService(world.prisma), world.guard);
    caseId = (await cases.create(world.orgId, world.matterId, aCase(), world.as(world.lead))).id;
  });
  afterEach(() => world.setState('open'));
  afterAll(() => world.prisma.$disconnect());

  it('adds a hearing at a time in Dhaka and stores it in UTC', async () => {
    const created = await add();
    expect(created).toMatchObject({ kind: 'hearing', status: 'scheduled', case: { caseNumber: 'TS 12/2027' }, responsible: [{ name: 'Lina Lead' }], creator: { name: 'Lina Lead' } });
    expect(created.startsAt.toISOString()).toBe('2027-01-14T04:30:00.000Z');
    expect(await world.prisma.auditLog.count({ where: { action: 'event.created', targetId: created.id } })).toBe(1);
    expect(await world.prisma.auditLog.count({ where: { action: 'case.created', targetId: caseId } })).toBe(1);
  });

  it('refuses a hearing without a case, or with a case of another Matter', async () => {
    await expect(add({ caseId: null })).rejects.toMatchObject(field('caseId'));
    const other = await cases.create(world.orgId, world.siblingId, aCase(), world.as(world.lead));
    await expect(add({ caseId: other.id })).rejects.toMatchObject(field('caseId'));
    const { id } = await add();
    await expect(events.update(world.orgId, world.matterId, id, hearing({ caseId: null }), world.as(world.lead))).rejects.toMatchObject(field('caseId'));
  });

  it('allows a meeting or a deadline without a case', async () => {
    for (const kind of ['meeting', 'deadline']) await expect(add({ kind, caseId: null })).resolves.toMatchObject({ kind, case: null });
  });

  it('refuses a new date on a closed case, but keeps the dates it had', async () => {
    const extra = await cases.create(world.orgId, world.matterId, aCase({ title: 'Appeal' }), world.as(world.lead));
    const { id } = await add({ caseId: extra.id });
    expect(await cases.update(world.orgId, world.matterId, extra.id, aCase({ title: 'Appeal', status: 'closed' }), world.as(world.lead))).toMatchObject({ status: 'closed' });
    await expect(add({ caseId: extra.id })).rejects.toMatchObject(field('caseId'));
    await expect(events.update(world.orgId, world.matterId, id, hearing({ caseId: extra.id, title: 'Moved hearing' }), world.as(world.lead))).resolves.toMatchObject({ title: 'Moved hearing' });
  });

  it('needs at least one person, from the Matter team', async () => {
    await expect(add({ responsibleIds: [] })).rejects.toMatchObject(field('responsibleIds'));
    for (const person of [world.outsider, world.stranger]) {
      await expect(add({ responsibleIds: [world.lead.membershipId, person.membershipId] })).rejects.toMatchObject(field('responsibleIds'));
    }
  });

  it('changes who is responsible, and can bring someone back', async () => {
    const { id } = await add();
    const change = async (people: string[]) => (await events.update(world.orgId, world.matterId, id, hearing({ responsibleIds: people }), world.as(world.teammate))).responsible.map((person) => person.name).sort();
    expect(await change([world.teammate.membershipId])).toEqual(['Tomal Teammate']);
    expect(await change([world.lead.membershipId, world.teammate.membershipId])).toEqual(['Lina Lead', 'Tomal Teammate']);
    expect(await world.prisma.eventResponsible.count({ where: { eventId: id } })).toBe(2);
  });

  it('moves through its states', async () => {
    const { id } = await add();
    for (const status of ['completed', 'missed', 'cancelled', 'scheduled']) {
      expect(await events.setStatus(world.orgId, world.matterId, id, { status }, world.as(world.lead))).toMatchObject({ status });
    }
    await expect(events.setStatus(world.orgId, world.matterId, id, { status: 'done' }, world.as(world.lead))).rejects.toMatchObject(field('status'));
  });

  it('names every field that is wrong', async () => {
    await expect(add({ kind: 'party', title: '', date: '2027-02-30', time: '25:00', responsibleIds: 'x', caseId: 'x' })).rejects.toMatchObject({
      status: 400,
      response: { fields: Object.fromEntries(['kind', 'title', 'date', 'responsibleIds', 'caseId'].map((name) => [name, expect.any(String) as string])) },
    });
    await expect(add({ time: '25:00' })).rejects.toMatchObject(field('time'));
    await expect(cases.create(world.orgId, world.matterId, {}, world.as(world.lead))).rejects.toMatchObject({ response: { fields: { title: expect.any(String) as string, court: expect.any(String) as string, caseNumber: expect.any(String) as string } } });
  });

  it('keeps everyone else out', async () => {
    const { id } = await add();
    const { orgId, matterId } = world;
    await expectShutOut(world, (req) => cases.list(orgId, matterId, req as never));
    await expectShutOut(world, (req) => cases.create(orgId, matterId, aCase(), req));
    await expectShutOut(world, (req) => cases.update(orgId, matterId, caseId, aCase({ status: 'active' }), req));
    await expectShutOut(world, (req) => events.list(orgId, matterId, req as never));
    await expectShutOut(world, (req) => events.create(orgId, matterId, hearing(), req));
    await expectShutOut(world, (req) => events.update(orgId, matterId, id, hearing(), req));
    await expectShutOut(world, (req) => events.setStatus(orgId, matterId, id, { status: 'completed' }, req));
  });

  it('hides and protects the dates of another Matter', async () => {
    const { id } = await add();
    const req = world.as(world.partner);
    expect((await events.list(world.orgId, world.siblingId, req)).some((event) => event.id === id)).toBe(false);
    await expect(events.setStatus(world.orgId, world.siblingId, id, { status: 'missed' }, req)).rejects.toMatchObject({ status: 404 });
    await expect(cases.update(world.orgId, world.siblingId, caseId, aCase({ status: 'closed' }), req)).rejects.toMatchObject({ status: 404 });
    for (const missing of [randomUUID(), 'abc']) await expect(events.setStatus(world.orgId, world.matterId, missing, { status: 'missed' }, req)).rejects.toMatchObject({ status: 404 });
  });

  it('can only be read once the Matter is Closed', async () => {
    await world.setState('closed');
    const closed = { status: 409, response: { code: 'MATTER_CLOSED' } };
    await expect(add()).rejects.toMatchObject(closed);
    await expect(cases.create(world.orgId, world.matterId, aCase(), world.as(world.lead))).rejects.toMatchObject(closed);
    await expect(events.list(world.orgId, world.matterId, world.as(world.lead))).resolves.not.toHaveLength(0);
  });
});
