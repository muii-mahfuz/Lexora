import { randomUUID } from 'node:crypto';

import type { Actor } from '../src/access/access-policy';
import { DocumentsController } from '../src/documents/documents.controller';
import { DocumentsService } from '../src/documents/documents.service';
import { StorageService } from '../src/storage/storage.service';
import { samples } from './support/files';
import { describeWithDatabase, expectShutOut, matterWorld, type MatterWorld } from './support/matter-world';

// Uses the real storage service from docker-compose.yml, as the browser does.
describeWithDatabase('Documents of a Matter', () => {
  let world: MatterWorld;
  let documents: DocumentsController;
  const storage = new StorageService();

  const details = (over: Record<string, unknown> = {}) => ({ name: 'Sale deed', category: 'evidence', tags: ['land', 'Deed'], ...over });
  const field = (name: string) => ({ status: 400, response: { fields: { [name]: expect.any(String) as string } } });
  const start = (fileName: string, size: number, by: Actor = world.lead) => documents.startUpload(world.orgId, world.matterId, { fileName, size }, world.as(by));
  async function send(fileName: string, bytes: Buffer, by?: Actor) {
    const { uploadId, url, headers } = await start(fileName, bytes.length, by);
    expect((await fetch(url, { method: 'PUT', headers, body: new Uint8Array(bytes) })).status).toBe(200);
    return { uploadId, fileName };
  }
  const upload = async (fileName = 'Sale deed.pdf', bytes: Buffer = samples.pdf) =>
    documents.create(world.orgId, world.matterId, { ...details(), ...await send(fileName, bytes) }, world.as(world.lead));
  const open = async (documentId: string, versionId: string) =>
    fetch((await documents.download(world.orgId, world.matterId, documentId, versionId, world.as(world.teammate))).url);

  beforeAll(async () => {
    world = await matterWorld();
    documents = new DocumentsController(new DocumentsService(world.prisma, storage), world.guard);
  });
  afterEach(() => world.setState('open'));
  afterAll(() => world.prisma.$disconnect());

  it('uploads a document, lists it and gives the same bytes back', async () => {
    const created = await upload();
    expect(created).toMatchObject({ name: 'Sale deed', category: 'evidence', tags: ['land', 'Deed'], creator: { name: 'Lina Lead' }, versions: [{ number: 1, kind: 'pdf', size: samples.pdf.length }] });
    expect((await documents.list(world.orgId, world.matterId, world.as(world.teammate)))[0]!.id).toBe(created.id);
    const file = await open(created.id, created.versions[0]!.id);
    expect(Buffer.from(await file.arrayBuffer())).toEqual(samples.pdf);
    expect(file.headers.get('content-disposition')).toContain('Sale deed.pdf');
    expect(await world.prisma.auditLog.count({ where: { action: 'document.uploaded', targetId: created.id } })).toBe(1);
    expect(JSON.stringify(created)).not.toContain(world.orgId);
  });

  it('keeps every version and opens the old one', async () => {
    const { id } = await upload('note.txt', Buffer.from('first'));
    const changed = await documents.addVersion(world.orgId, world.matterId, id, await send('note.pdf', samples.pdf, world.teammate), world.as(world.teammate));
    expect(changed.versions.map(({ number, kind, uploadedBy }) => [number, kind, uploadedBy.name])).toEqual([[2, 'pdf', 'Tomal Teammate'], [1, 'txt', 'Lina Lead']]);
    const old = await open(id, changed.versions[1]!.id);
    expect(await old.text()).toBe('first');
    expect(old.headers.get('content-disposition')).toContain('Sale deed (version 1).txt');
  });

  it('gives each version its own number when two arrive at once', async () => {
    const { id } = await upload();
    const files = await Promise.all([1, 2, 3].map((n) => send('note.txt', Buffer.from(`copy ${n}`))));
    await Promise.all(files.map((file) => documents.addVersion(world.orgId, world.matterId, id, file, world.as(world.lead))));
    const document = (await documents.list(world.orgId, world.matterId, world.as(world.lead))).find((row) => row.id === id)!;
    expect(document.versions.map((version) => version.number)).toEqual([4, 3, 2, 1]);
  });

  it('refuses a wrong type and a file over 25 MB before anything is sent', async () => {
    for (const name of ['run.exe', 'macro.docm', 'noending']) await expect(start(name, 10)).rejects.toMatchObject(field('fileName'));
    for (const size of [0, -1, 1.5, 25 * 1024 * 1024 + 1]) await expect(start('big.pdf', size)).rejects.toMatchObject(field('size'));
    await expect(start('big.pdf', 25 * 1024 * 1024)).resolves.toMatchObject({ url: expect.any(String) as string });
  });

  it('refuses a file that is not what its name says, and keeps no record or copy of it', async () => {
    const before = await world.prisma.document.count({ where: { matterId: world.matterId } });
    const kept = jest.spyOn(storage, 'discard');
    const fake = await send('invoice.pdf', Buffer.from('MZ this is a program'));
    await expect(documents.create(world.orgId, world.matterId, { ...details(), ...fake }, world.as(world.lead))).rejects.toMatchObject(field('fileName'));
    expect(await world.prisma.document.count({ where: { matterId: world.matterId } })).toBe(before);
    expect(kept).toHaveBeenCalledTimes(2);
    for (const [key] of kept.mock.calls) expect(await storage.sizeOf(key)).toBeNull();
    kept.mockRestore();
  });

  it('cannot be changed through the old upload link', async () => {
    const { uploadId, url, headers } = await start('Sale deed.pdf', samples.pdf.length);
    const put = (body: Buffer) => fetch(url, { method: 'PUT', headers, body: new Uint8Array(body) });
    await put(samples.pdf);
    const created = await documents.create(world.orgId, world.matterId, { ...details(), uploadId, fileName: 'Sale deed.pdf' }, world.as(world.lead));
    await put(Buffer.alloc(samples.pdf.length, 'x'));
    const file = await open(created.id, created.versions[0]!.id);
    expect(Buffer.from(await file.arrayBuffer())).toEqual(samples.pdf);
  });

  it('lets only the person who uploaded a file record it, once, and only in that Matter', async () => {
    const file = await send('Sale deed.pdf', samples.pdf);
    const body = { ...details(), ...file };
    const missing = { status: 409, response: { code: 'UPLOAD_MISSING' } };
    await expect(documents.create(world.orgId, world.matterId, body, world.as(world.teammate))).rejects.toMatchObject(missing);
    await expect(documents.create(world.orgId, world.siblingId, body, world.as(world.lead))).rejects.toMatchObject(missing);
    await expect(documents.create(world.orgId, world.matterId, body, world.as(world.lead))).resolves.toBeDefined();
    await expect(documents.create(world.orgId, world.matterId, body, world.as(world.lead))).rejects.toMatchObject(missing);
  });

  it('refuses an expired link and an address without a link', async () => {
    const { versions } = await upload();
    const { fileKey } = await world.prisma.documentVersion.findUniqueOrThrow({ where: { id: versions[0]!.id } });
    const expired = await storage.signDownload(fileKey, 'x.pdf', new Date(Date.now() - 2 * 60_000));
    expect((await fetch(expired)).status).toBe(403);
    expect((await fetch(expired.split('?')[0]!)).status).toBe(403);
  });

  it('changes the name, category and tags', async () => {
    const { id } = await upload();
    expect(await documents.update(world.orgId, world.matterId, id, details({ name: 'Mutation papers', category: 'court_order', tags: ['Land', 'land', 'khatian'] }), world.as(world.teammate)))
      .toMatchObject({ name: 'Mutation papers', category: 'court_order', tags: ['Land', 'khatian'] });
    await expect(documents.update(world.orgId, world.matterId, id, { category: 'x', tags: [''] }, world.as(world.lead)))
      .rejects.toMatchObject({ response: { fields: { name: expect.any(String) as string, category: expect.any(String) as string, tags: expect.any(String) as string } } });
  });

  it('says so when storage does not answer, and saves nothing', async () => {
    const broken = { ...storage, newKey: () => 'x', sizeOf: () => Promise.reject(new Error('down')), discard: () => Promise.reject(new Error('down')) } as unknown as StorageService;
    const controller = new DocumentsController(new DocumentsService(world.prisma, broken), world.guard);
    await expect(controller.create(world.orgId, world.matterId, { ...details(), uploadId: randomUUID(), fileName: 'a.pdf' }, world.as(world.lead)))
      .rejects.toMatchObject({ status: 503, response: { code: 'STORAGE_UNAVAILABLE' } });
    const { id, versions } = await upload();
    await expect(controller.download(world.orgId, world.matterId, id, versions[0]!.id, world.as(world.lead))).rejects.toMatchObject({ status: 503 });
  });

  it('keeps the file when the answer to a finished save is lost', async () => {
    const lostAnswer = new Proxy(world.prisma, {
      get: (target, name) => name === '$transaction'
        ? async (work: (tx: never) => Promise<unknown>) => { await target.$transaction(work as never); throw new Error('connection lost'); }
        : Reflect.get(target, name) as unknown,
    });
    const controller = new DocumentsController(new DocumentsService(lostAnswer, storage), world.guard);
    const body = { ...details({ name: 'Lost answer' }), ...await send('Sale deed.pdf', samples.pdf) };
    await expect(controller.create(world.orgId, world.matterId, body, world.as(world.lead))).rejects.toThrow('connection lost');
    const saved = (await documents.list(world.orgId, world.matterId, world.as(world.lead))).find((row) => row.name === 'Lost answer')!;
    expect((await open(saved.id, saved.versions[0]!.id)).status).toBe(200);
  });

  describe('restricted documents', () => {
    const restrict = (id: string, allowed: Actor[], by: Actor = world.lead) =>
      documents.setAccess(world.orgId, world.matterId, id, { restricted: true, allowedIds: allowed.map((person) => person.membershipId) }, world.as(by));
    const sees = async (person: Actor, id: string) => (await documents.list(world.orgId, world.matterId, world.as(person))).some((row) => row.id === id);

    it('are named and opened only for the people listed, the Responsible Lawyer and Managing Partners', async () => {
      const { id, versions } = await upload();
      const opens = (person: Actor) => documents.download(world.orgId, world.matterId, id, versions[0]!.id, world.as(person));
      expect(await restrict(id, [])).toMatchObject({ restricted: true, allowed: [] });
      expect([await sees(world.lead, id), await sees(world.partner, id), await sees(world.teammate, id)]).toEqual([true, true, false]);
      await expect(opens(world.teammate)).rejects.toMatchObject({ status: 404 });
      await expect(documents.update(world.orgId, world.matterId, id, details(), world.as(world.teammate))).rejects.toMatchObject({ status: 404 });
      await expect(restrict(id, [world.teammate], world.teammate)).rejects.toMatchObject({ status: 404 });

      expect(await restrict(id, [world.teammate])).toMatchObject({ allowed: [{ name: 'Tomal Teammate' }] });
      expect(await sees(world.teammate, id)).toBe(true);
      await expect(opens(world.teammate)).resolves.toBeDefined();
      await restrict(id, []);
      expect(await sees(world.teammate, id)).toBe(false);
      await restrict(id, [world.teammate]);
      expect(await documents.setAccess(world.orgId, world.matterId, id, { restricted: false, allowedIds: [world.teammate.membershipId] }, world.as(world.lead))).toMatchObject({ restricted: false, allowed: [] });
      expect(await sees(world.teammate, id)).toBe(true);
      expect(await world.prisma.auditLog.count({ where: { action: 'document.access_changed', targetId: id } })).toBe(5);
    });

    it('are restricted by the Responsible Lawyer only, and to people on the team only', async () => {
      const { id } = await upload();
      for (const person of [world.teammate, world.partner]) await expect(restrict(id, [], person)).rejects.toMatchObject({ status: 403 });
      for (const person of [world.outsider, world.admin, world.stranger]) await expect(restrict(id, [person])).rejects.toMatchObject(field('allowedIds'));
      await expect(documents.setAccess(world.orgId, world.matterId, id, { restricted: 'yes' }, world.as(world.lead))).rejects.toMatchObject(field('restricted'));
      await expect(documents.setAccess(world.orgId, world.matterId, id, { restricted: true }, world.as(world.lead))).rejects.toMatchObject(field('allowedIds'));
      expect(await sees(world.teammate, id)).toBe(true);
    });
  });

  it('archives a document and brings it back, and changes nothing in it meanwhile', async () => {
    const { id, versions } = await upload();
    const archive = (archived: boolean, by: Actor) => documents.setArchived(world.orgId, world.matterId, id, { archived }, world.as(by));
    await expect(archive(true, world.teammate)).rejects.toMatchObject({ status: 403 });
    expect(await archive(true, world.lead)).toMatchObject({ archivedAt: expect.any(Date) as Date });
    expect((await documents.list(world.orgId, world.matterId, world.as(world.teammate))).find((row) => row.id === id)?.archivedAt).toBeInstanceOf(Date);
    expect((await open(id, versions[0]!.id)).status).toBe(200);
    const archived = { status: 409, response: { code: 'DOCUMENT_ARCHIVED' } };
    await expect(documents.update(world.orgId, world.matterId, id, details(), world.as(world.lead))).rejects.toMatchObject(archived);
    await expect(documents.setAccess(world.orgId, world.matterId, id, { restricted: true, allowedIds: [] }, world.as(world.lead))).rejects.toMatchObject(archived);
    await expect(documents.addVersion(world.orgId, world.matterId, id, await send('note.txt', Buffer.from('late')), world.as(world.lead))).rejects.toMatchObject(archived);
    await archive(true, world.partner);
    expect(await archive(false, world.partner)).toMatchObject({ archivedAt: null, versions: [{ number: 1 }] });
    expect(await world.prisma.auditLog.findMany({ where: { targetId: id, action: { in: ['document.archived', 'document.restored'] } }, select: { action: true }, orderBy: { at: 'asc' } })).toEqual([{ action: 'document.archived' }, { action: 'document.restored' }]);
  });

  it('keeps everyone else out', async () => {
    const { id, versions } = await upload();
    const { orgId, matterId } = world;
    const file = { uploadId: randomUUID(), fileName: 'a.pdf' };
    await expectShutOut(world, (req) => documents.list(orgId, matterId, req as never));
    await expectShutOut(world, (req) => documents.startUpload(orgId, matterId, { fileName: 'a.pdf', size: 5 }, req));
    await expectShutOut(world, (req) => documents.create(orgId, matterId, { ...details(), ...file }, req));
    await expectShutOut(world, (req) => documents.update(orgId, matterId, id, details(), req));
    await expectShutOut(world, (req) => documents.addVersion(orgId, matterId, id, file, req));
    await expectShutOut(world, (req) => documents.setAccess(orgId, matterId, id, { restricted: false }, req));
    await expectShutOut(world, (req) => documents.setArchived(orgId, matterId, id, { archived: true }, req));
    await expectShutOut(world, (req) => documents.download(orgId, matterId, id, versions[0]!.id, req));
  });

  it('finds no document through another Matter, and no version through another document', async () => {
    const first = await upload();
    const second = await upload();
    const req = world.as(world.partner);
    await expect(documents.download(world.orgId, world.siblingId, first.id, first.versions[0]!.id, req)).rejects.toMatchObject({ status: 404 });
    await expect(documents.download(world.orgId, world.matterId, first.id, second.versions[0]!.id, req)).rejects.toMatchObject({ status: 404 });
    await expect(documents.update(world.orgId, world.siblingId, first.id, details(), req)).rejects.toMatchObject({ status: 404 });
    for (const id of [randomUUID(), 'abc']) await expect(documents.download(world.orgId, world.matterId, id, id, req)).rejects.toMatchObject({ status: 404 });
  });

  it('can still be opened, but not changed, once the Matter is Closed', async () => {
    const { id, versions } = await upload();
    await world.setState('closed');
    await expect(start('a.pdf', 5)).rejects.toMatchObject({ status: 409, response: { code: 'MATTER_CLOSED' } });
    await expect(documents.setAccess(world.orgId, world.matterId, id, { restricted: true, allowedIds: [] }, world.as(world.lead))).rejects.toMatchObject({ status: 409 });
    await expect(documents.setArchived(world.orgId, world.matterId, id, { archived: true }, world.as(world.lead))).rejects.toMatchObject({ status: 409 });
    expect((await open(id, versions[0]!.id)).status).toBe(200);
  });
});
