import { randomUUID } from 'node:crypto';

import { PrismaService } from '../src/common/prisma/prisma.service';

const dbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;
const soon = new Date('2027-01-14T04:30:00Z');

describeWithDb('Tables for work inside a Matter', () => {
  let prisma: PrismaService;
  let ours: Awaited<ReturnType<typeof createMatter>>;
  let theirs: Awaited<ReturnType<typeof createMatter>>;

  async function createMatter(firm?: { organizationId: string; memberId: string }) {
    const suffix = randomUUID();
    const organizationId = firm?.organizationId ?? (await prisma.organization.create({ data: { name: `Tables Firm ${suffix}` } })).id;
    const memberId = firm?.memberId ?? (await prisma.membership.create({
      data: { organizationId, emailNormalized: `tables-${suffix}@lexora.test`, role: 'managing_partner', state: 'active' },
    })).id;
    const client = await prisma.client.create({ data: { organizationId, type: 'company', name: 'Tables Client', nameNormalized: 'tables client', status: 'active' } });
    const intake = await prisma.intakeRequest.create({
      data: { organizationId, clientId: client.id, applicantName: client.name, applicantEmail: 'client@lexora.test', summary: 'Tables test request.', source: 'staff', state: 'accepted' },
    });
    const matter = await prisma.matter.create({
      data: { organizationId, number: `T-${suffix}`, title: 'Tables Matter', clientId: client.id, intakeRequestId: intake.id, responsibleLawyerId: memberId, billingModel: 'hourly' },
    });
    return { organizationId, memberId, matterId: matter.id };
  }

  const caseIn = ({ organizationId, matterId, memberId }: typeof ours) =>
    prisma.case.create({ data: { organizationId, matterId, creatorId: memberId, title: 'Suit', court: 'District Court, Dhaka', caseNumber: '12/2027' } });
  const taskIn = ({ organizationId, matterId, memberId }: typeof ours) =>
    prisma.task.create({ data: { organizationId, matterId, assigneeId: memberId, creatorId: memberId, title: 'File the reply', dueAt: soon } });
  const eventIn = ({ organizationId, matterId, memberId }: typeof ours, kind: 'hearing' | 'meeting', caseId?: string) =>
    prisma.event.create({ data: { organizationId, matterId, creatorId: memberId, kind, title: 'First hearing', startsAt: soon, caseId } });
  const documentIn = ({ organizationId, matterId, memberId }: typeof ours) =>
    prisma.document.create({ data: { organizationId, matterId, creatorId: memberId, name: 'Plaint', category: 'pleading' } });
  const versionOf = (documentId: string, number: number, size = 1024) =>
    prisma.documentVersion.create({
      data: { organizationId: ours.organizationId, documentId, uploadedById: ours.memberId, number, size, mime: 'application/pdf', fileKey: randomUUID() },
    });

  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    prisma = new PrismaService();
    await prisma.$connect();
    ours = await createMatter();
    theirs = await createMatter();
  });

  afterAll(async () => { await prisma.$disconnect(); });

  it('needs a case for a hearing, but not for a meeting', async () => {
    await expect(eventIn(ours, 'hearing')).rejects.toThrow('event_hearing_has_case_check');
    await expect(eventIn(ours, 'meeting')).resolves.toMatchObject({ status: 'scheduled' });
    await expect(eventIn(ours, 'hearing', (await caseIn(ours)).id)).resolves.toMatchObject({ kind: 'hearing' });
  });

  it('refuses a case from another Matter or another firm', async () => {
    const sibling = await createMatter(ours);
    await expect(eventIn(ours, 'hearing', (await caseIn(sibling)).id)).rejects.toMatchObject({ code: 'P2003' });
    await expect(eventIn(ours, 'hearing', (await caseIn(theirs)).id)).rejects.toMatchObject({ code: 'P2003' });
  });

  it('refuses a note or checklist item on a task from another Matter', async () => {
    const task = await taskIn(await createMatter(ours));
    const { organizationId, matterId, memberId } = ours;
    await expect(prisma.comment.create({ data: { organizationId, matterId, authorId: memberId, taskId: task.id, body: 'Note' } })).rejects.toMatchObject({ code: 'P2003' });
    await expect(prisma.checklistItem.create({ data: { organizationId, matterId, taskId: task.id, position: 0, text: 'Item' } })).rejects.toMatchObject({ code: 'P2003' });
  });

  it('refuses another firm’s people and Matters', async () => {
    await expect(taskIn({ ...ours, memberId: theirs.memberId })).rejects.toMatchObject({ code: 'P2003' });
    await expect(documentIn({ ...ours, matterId: theirs.matterId })).rejects.toMatchObject({ code: 'P2003' });
    await expect(prisma.notification.create({
      data: { organizationId: ours.organizationId, membershipId: theirs.memberId, matterId: ours.matterId, type: 'matter_assigned', targetType: 'matter', targetId: ours.matterId },
    })).rejects.toMatchObject({ code: 'P2003' });
  });

  it('keeps every document version as it was saved', async () => {
    const document = await documentIn(ours);
    const first = await versionOf(document.id, 1);
    await expect(versionOf(document.id, 1)).rejects.toMatchObject({ code: 'P2002' });
    await expect(versionOf(document.id, 2)).resolves.toMatchObject({ number: 2 });
    await expect(prisma.documentVersion.update({ where: { id: first.id }, data: { mime: 'text/plain' } })).rejects.toThrow('never changed');
    await expect(prisma.documentVersion.delete({ where: { id: first.id } })).rejects.toThrow('never changed');
  });

  it('refuses an empty file and one over 25 MB', async () => {
    const document = await documentIn(ours);
    await expect(versionOf(document.id, 1, 0)).rejects.toThrow('document_version_size_check');
    await expect(versionOf(document.id, 1, 25 * 1024 * 1024 + 1)).rejects.toThrow('document_version_size_check');
    await expect(versionOf(document.id, 1, 25 * 1024 * 1024)).resolves.toBeDefined();
  });

  it('keeps a note and its mentions as they were saved', async () => {
    const { organizationId, matterId, memberId } = ours;
    const note = await prisma.comment.create({
      data: { organizationId, matterId, authorId: memberId, body: 'The client called.', mentions: { create: { membershipId: memberId } } },
      include: { mentions: true },
    });
    await expect(prisma.comment.update({ where: { id: note.id }, data: { body: 'Changed' } })).rejects.toThrow('never changed');
    await expect(prisma.commentMention.delete({ where: { id: note.mentions[0]!.id } })).rejects.toThrow('never changed');
  });
});
