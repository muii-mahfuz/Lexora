import { NotesController } from '../src/notes/notes.controller';
import { NotesService } from '../src/notes/notes.service';
import { describeWithDatabase, expectShutOut, matterWorld, type MatterWorld } from './support/matter-world';

describeWithDatabase('Internal notes', () => {
  let world: MatterWorld;
  let notes: NotesController;
  const add = (body: string, taskId?: string) => notes.create(world.orgId, world.matterId, { body, taskId }, world.as(world.lead));
  const task = async (matterId: string) => (await world.prisma.task.create({
    data: { organizationId: world.orgId, matterId, title: 'A task', assigneeId: world.lead.membershipId, creatorId: world.lead.membershipId, dueAt: new Date(), priority: 'low' },
  })).id;

  beforeAll(async () => {
    world = await matterWorld();
    notes = new NotesController(new NotesService(world.prisma), world.guard);
  });
  afterEach(() => world.setState('open'));
  afterAll(() => world.prisma.$disconnect());

  it('adds notes to the Matter and to a task, newest first', async () => {
    const taskId = await task(world.matterId);
    await add('  First.\n\nবাংলায় একটি নোট।  ');
    await add('On the task', taskId);
    expect(await notes.list(world.orgId, world.matterId, world.as(world.teammate))).toMatchObject([
      { body: 'On the task', task: { id: taskId, title: 'A task' }, author: { name: 'Lina Lead' } },
      { body: 'First.\n\nবাংলায় একটি নোট।', task: null },
    ]);
    expect(await notes.list(world.orgId, world.siblingId, world.as(world.partner))).toEqual([]);
  });

  it('refuses a task of another Matter, an empty note and one that is too long', async () => {
    const fields = (name: string) => ({ status: 400, response: { fields: { [name]: expect.any(String) as string } } });
    await expect(add('x', await task(world.siblingId))).rejects.toMatchObject(fields('taskId'));
    await expect(add('x', 'abc')).rejects.toMatchObject(fields('taskId'));
    await expect(add('  ')).rejects.toMatchObject(fields('body'));
    await expect(add('x'.repeat(5001))).rejects.toMatchObject(fields('body'));
  });

  it('keeps a saved note as it was written', async () => {
    const { id } = await add('As written');
    await expect(world.prisma.comment.update({ where: { id }, data: { body: 'Changed' } })).rejects.toThrow();
  });

  it('keeps everyone else out', async () => {
    await expectShutOut(world, (req) => notes.list(world.orgId, world.matterId, req as never));
    await expectShutOut(world, (req) => notes.create(world.orgId, world.matterId, { body: 'x' }, req));
    await expectShutOut(world, (req) => notes.people(world.orgId, world.matterId, req));
  });

  it('can only be read once the Matter is Closed', async () => {
    await world.setState('closed');
    await expect(add('Too late')).rejects.toMatchObject({ status: 409, response: { code: 'MATTER_CLOSED' } });
    await expect(notes.list(world.orgId, world.matterId, world.as(world.lead))).resolves.not.toHaveLength(0);
  });
});
