import type { ConflictMatch } from '../src/clients-intake/conflict-matcher';
import { ClientsIntakeService } from '../src/clients-intake/clients-intake.service';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { MattersService } from '../src/matters/matters.service';
import { demoId, loadDemoData } from '../scripts/demo-data';
import { loadDemoLinks } from '../scripts/demo-links';
import { loadDemoWork } from '../scripts/demo-work';

const dbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;
const FIRM_A = '11111111-1111-4111-8111-111111111111';
const FIRM_B = '22222222-2222-4222-8222-222222222222';

describeWithDb('Demo data', () => {
  let prisma: PrismaService;
  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    prisma = new PrismaService();
    await prisma.$connect();
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('covers every stage, follows the app’s rules and loads only once', async () => {
    const undo = new Error('undo');
    await expect(prisma.$transaction(async (tx) => {
      const first = await loadDemoData(tx, 'hash');
      if (!first.loaded) throw undo; // This database already has it.
      expect((await loadDemoData(tx, 'hash')).loaded).toBe(false);

      const requests = await tx.intakeRequest.findMany({ where: { organizationId: FIRM_A }, include: { matter: true, parties: true } });
      expect(new Set(requests.map((row) => row.state)).size).toBe(6);
      for (const row of requests) {
        expect(Boolean(row.matter)).toBe(row.state === 'accepted');
        if (['accepted', 'rejected', 'awaiting_approval'].includes(row.state)) expect(row.conflictResult).not.toBeNull();
        if (row.state === 'rejected' || (row.state === 'accepted' && row.conflictResult === 'potential_conflict')) expect(row.decisionReason).toBeTruthy();
        expect(row.updatedAt.getTime()).toBeLessThanOrEqual(Date.now());
      }

      const matters = await tx.matter.findMany({ where: { organizationId: FIRM_A }, include: { members: true, responsibleLawyer: true }, orderBy: { createdAt: 'asc' } });
      expect(new Set(matters.map((row) => row.state))).toEqual(new Set(['open', 'on_hold', 'closed']));
      for (const row of matters) {
        expect(row.responsibleLawyer).toMatchObject({ role: 'lawyer', state: 'active' });
        expect(row.members.some((member) => member.membershipId === row.responsibleLawyerId)).toBe(true);
      }
      throw undo;
    }, { timeout: 60_000 })).rejects.toBe(undo);
  }, 70_000);

  it('fills the Matters with work that follows the app’s rules, also when the Matters were already there', async () => {
    const undo = new Error('undo');
    await expect(prisma.$transaction(async (tx) => {
      await loadDemoData(tx, 'hash');
      let files = 0;
      const store = () => Promise.resolve(`test/${process.pid}/${++files}`);
      if (!(await loadDemoWork(tx, store)).loaded) throw undo; // This database already has it.
      expect((await loadDemoWork(tx, store)).loaded).toBe(false);

      const now = Date.now();
      const matters = await tx.matter.findMany({
        where: { organizationId: { in: [FIRM_A, FIRM_B] } },
        include: { members: true, tasks: true, cases: true, documents: { include: { versions: true } }, comments: true, events: { include: { responsible: true } } },
      });
      for (const matter of matters) {
        const team = new Set(matter.members.map((member) => member.membershipId));
        const dated = [...matter.tasks, ...matter.cases, ...matter.events, ...matter.documents, ...matter.comments];
        for (const row of dated) {
          expect(row.createdAt.getTime()).toBeGreaterThanOrEqual(matter.createdAt.getTime());
          expect(row.createdAt.getTime()).toBeLessThanOrEqual(matter.closedAt?.getTime() ?? now);
        }
        for (const task of matter.tasks) expect(team.has(task.assigneeId)).toBe(true);
        for (const event of matter.events) {
          expect(event.responsible.length).toBeGreaterThan(0);
          expect(event.responsible.every((row) => team.has(row.membershipId))).toBe(true);
          expect([5, 6]).not.toContain(new Date(event.startsAt.getTime() + 6 * 60 * 60 * 1000).getUTCDay());
          if (event.status === 'completed' || event.status === 'missed') expect(event.startsAt.getTime()).toBeLessThan(now);
        }
        for (const document of matter.documents) expect(document.versions.length).toBeGreaterThan(0);
      }
      const all = (pick: (matter: typeof matters[number]) => unknown[]) => matters.flatMap(pick).length;
      expect(all((matter) => matter.tasks)).toBeGreaterThan(10);
      expect(all((matter) => matter.documents)).toBeGreaterThan(5);
      expect(all((matter) => matter.comments)).toBeGreaterThan(5);
      throw undo;
    }, { timeout: 60_000 })).rejects.toBe(undo);
  }, 70_000);

  it('adds a restricted document, an archived one, a mention and unread notifications, only once', async () => {
    const undo = new Error('undo');
    await expect(prisma.$transaction(async (tx) => {
      let files = 0;
      const store = () => Promise.resolve(`test/${process.pid}/links/${++files}`);
      await loadDemoData(tx, 'hash');
      await loadDemoWork(tx, store);
      if (!(await loadDemoLinks(tx, store)).loaded) throw undo; // This database already has them.
      expect((await loadDemoLinks(tx, store)).loaded).toBe(false);

      // Only the records of this step, because this database may hold others.
      const ours = { gte: demoId('3', 'document', 251), lte: demoId('3', 'document', 299) };
      const matter = await tx.matter.findFirstOrThrow({
        where: { id: demoId('3', 'matter', 2) },
        include: { documents: { where: { id: ours }, include: { access: true } }, comments: { where: { id: demoId('3', 'note', 251) }, include: { mentions: true } } },
      });
      expect(matter.documents.filter((row) => row.restricted)).toMatchObject([{ name: 'Settlement limits', creatorId: matter.responsibleLawyerId, access: [] }]);
      expect(matter.documents.filter((row) => row.archivedAt)).toHaveLength(1);
      expect(matter.comments.flatMap((row) => row.mentions)).toMatchObject([{ membershipId: matter.responsibleLawyerId }]);
      const news = await tx.notification.findMany({ where: { targetId: { in: [demoId('3', 'note', 251), demoId('3', 'task', 201)] }, matterId: matter.id }, orderBy: { createdAt: 'asc' } });
      expect(news.map((row) => row.type)).toEqual(['task_assigned', 'mentioned']);
      throw undo;
    }, { timeout: 60_000 })).rejects.toBe(undo);
  }, 70_000);

  it('leaves numbering and conflict checks working through the real services', async () => {
    const undo = new Error('undo');
    await expect(prisma.$transaction(async (tx) => {
      await loadDemoData(tx, 'hash');
      // The services open their own transaction, so hand them this one.
      const inside = { ...tx, $transaction: (work: (client: typeof tx) => unknown) => work(tx) } as unknown as PrismaService;
      const intake = new ClientsIntakeService(inside);
      const find = (applicantName: string) => tx.intakeRequest.findFirstOrThrow({ where: { organizationId: FIRM_A, applicantName, state: 'awaiting_approval' } });

      const conflicted = await find('Sundarban Agro Exports');
      const matches = await intake.listConflictMatches(FIRM_A, conflicted.id) as { ok: true; data: { matches: ConflictMatch[] } };
      expect(matches.data.matches.map((match) => match.name)).toEqual(expect.arrayContaining(['Karnaphuli Traders', 'Rahman & Co.']));
      const otherFirm = await tx.client.findFirstOrThrow({ where: { organizationId: FIRM_B, name: 'Karnaphuli Traders' } });
      expect(matches.data.matches.some((match) => match.referenceId === otherFirm.id)).toBe(false);

      const request = await find('Hasan Mahmud');
      const partner = await tx.membership.findFirstOrThrow({ where: { organizationId: FIRM_A, emailNormalized: 'partner.a@lexora.test' } });
      const lawyer = await tx.membership.findFirstOrThrow({ where: { organizationId: FIRM_A, role: 'lawyer', state: 'active' } });
      const accepted = await new MattersService(inside).decideIntake(FIRM_A, request.id, partner.identityId!, partner.id, 'test', 'accept', { title: 'Unpaid benefits', responsibleLawyerId: lawyer.id, billingModel: 'hourly' });
      expect(accepted).toMatchObject({ ok: true });
      throw undo;
    }, { timeout: 60_000 })).rejects.toBe(undo);
  }, 70_000);
});
