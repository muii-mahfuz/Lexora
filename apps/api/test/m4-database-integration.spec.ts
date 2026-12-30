import { randomUUID } from 'node:crypto';

import { DashboardService } from '../src/dashboard/dashboard.service';
import { MattersService } from '../src/matters/matters.service';
import { PrismaService } from '../src/common/prisma/prisma.service';

const dbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb('M4 PostgreSQL decisions, Matters, and dashboard', () => {
  let prisma: PrismaService;
  let matters: MattersService;
  let dashboard: DashboardService;

  async function createFixture(conflictResult: 'clear' | 'potential_conflict' = 'clear') {
    const suffix = randomUUID();
    const organization = await prisma.organization.create({ data: { name: `M4 Firm ${suffix}` } });
    const partnerIdentity = await prisma.identity.create({
      data: { email: `partner-${suffix}@lexora.test`, passwordHash: 'hash', fullName: 'M4 Partner', phone: '+8801700010101' },
    });
    const lawyerIdentity = await prisma.identity.create({
      data: { email: `lawyer-${suffix}@lexora.test`, passwordHash: 'hash', fullName: 'M4 Lawyer', phone: '+8801700010102' },
    });
    const partner = await prisma.membership.create({
      data: { organizationId: organization.id, identityId: partnerIdentity.id, emailNormalized: partnerIdentity.email, role: 'managing_partner', state: 'active' },
    });
    const lawyer = await prisma.membership.create({
      data: { organizationId: organization.id, identityId: lawyerIdentity.id, emailNormalized: lawyerIdentity.email, role: 'lawyer', state: 'active' },
    });
    const client = await prisma.client.create({
      data: { organizationId: organization.id, type: 'company', name: `M4 Client ${suffix}`, nameNormalized: `m4 client ${suffix}`, status: 'prospective' },
    });
    const intake = await prisma.intakeRequest.create({
      data: {
        organizationId: organization.id,
        clientId: client.id,
        applicantName: client.name,
        applicantEmail: partnerIdentity.email,
        summary: 'M4 integration test intake request.',
        source: 'staff',
        state: 'awaiting_approval',
        conflictResult,
        conflictNotes: 'Conflict check reviewed for M4 integration test.',
        submittedById: partner.id,
        checkedById: partner.id,
        checkedAt: new Date(),
      },
    });
    const party = await prisma.party.create({
      data: { organizationId: organization.id, intakeRequestId: intake.id, name: client.name, nameNormalized: client.name.toLowerCase(), kind: 'client' },
    });
    return { organization, partnerIdentity, partner, lawyer, client, intake, party };
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    prisma = new PrismaService();
    await prisma.$connect();
    matters = new MattersService(prisma);
    dashboard = new DashboardService(prisma);
  });

  afterAll(async () => { await prisma.$disconnect(); });

  it('accepts one concurrent decision and atomically creates the numbered Matter and initial assignment', async () => {
    const fixture = await createFixture();
    const input = { title: 'M4 Commercial Matter', responsibleLawyerId: fixture.lawyer.id, billingModel: 'hourly' as const };
    const results = await Promise.all([
      matters.decideIntake(fixture.organization.id, fixture.intake.id, fixture.partnerIdentity.id, fixture.partner.id, 'm4-accept-a', 'accept', input),
      matters.decideIntake(fixture.organization.id, fixture.intake.id, fixture.partnerIdentity.id, fixture.partner.id, 'm4-accept-b', 'accept', input),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok)).toHaveLength(1);
    const created = await prisma.matter.findUnique({
      where: { intakeRequestId: fixture.intake.id },
      include: { members: true },
    });
    expect(created?.number).toMatch(/^LEX-MAT-\d{4}-001$/);
    expect(created?.members.some((member) => member.membershipId === fixture.lawyer.id && member.removedAt === null)).toBe(true);
    expect((await prisma.intakeRequest.findUnique({ where: { id: fixture.intake.id } }))?.state).toBe('accepted');
    expect((await prisma.party.findUnique({ where: { id: fixture.party.id } }))?.matterId).toBe(created?.id);
    expect(await prisma.auditLog.count({ where: { organizationId: fixture.organization.id, targetId: created?.id, action: { in: ['matter.created', 'matter.lawyer_assigned'] } } })).toBe(2);

    const assignedEmail = `second-${randomUUID()}@lexora.test`;
    const assignedIdentity = await prisma.identity.create({
      data: { email: assignedEmail, passwordHash: 'hash', fullName: 'Second Lawyer', phone: '+8801700010103' },
    });
    const assigned = await prisma.membership.create({
      data: {
        organizationId: fixture.organization.id,
        identityId: assignedIdentity.id,
        emailNormalized: assignedEmail,
        role: 'lawyer', state: 'active',
      },
    });
    const assignResult = await matters.assignLawyer(fixture.organization.id, created!.id, assigned.id, { identityId: fixture.partnerIdentity.id, membershipId: fixture.partner.id }, 'm4-assign');
    expect(assignResult.ok).toBe(true);
    const overview = await dashboard.getOverview(fixture.organization.id, {
      identityId: fixture.partnerIdentity.id,
      organizationId: fixture.organization.id,
      membershipId: fixture.partner.id,
      state: 'active',
      role: 'managing_partner',
    });
    expect(overview.matters.open).toBe(1);
    expect(overview.intakes?.awaitingApproval).toBe(0);
  });

  it('requires a written reason for potential conflicts and records rejection without creating a Matter', async () => {
    const potential = await createFixture('potential_conflict');
    const accepted = await matters.decideIntake(
      potential.organization.id,
      potential.intake.id,
      potential.partnerIdentity.id,
      potential.partner.id,
      'm4-potential-no-reason',
      'accept',
      { title: 'Potential Conflict Matter', responsibleLawyerId: potential.lawyer.id, billingModel: 'fixed_fee' },
    );
    expect(accepted).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });
    expect(await prisma.matter.count({ where: { organizationId: potential.organization.id } })).toBe(0);
    expect((await prisma.intakeRequest.findUnique({ where: { id: potential.intake.id } }))?.state).toBe('awaiting_approval');

    const rejectedFixture = await createFixture();
    const rejected = await matters.decideIntake(
      rejectedFixture.organization.id,
      rejectedFixture.intake.id,
      rejectedFixture.partnerIdentity.id,
      rejectedFixture.partner.id,
      'm4-reject',
      'reject',
      { reason: 'Outside the firm practice area.' },
    );
    expect(rejected).toMatchObject({ ok: true, data: { state: 'rejected' } });
    expect(await prisma.matter.count({ where: { organizationId: rejectedFixture.organization.id } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { organizationId: rejectedFixture.organization.id, action: 'intake.rejected' } })).toBe(1);
  });

  it('waits for a Matter that is being closed, then refuses the change', async () => {
    const fixture = await createFixture();
    const accepted = await matters.decideIntake(
      fixture.organization.id, fixture.intake.id, fixture.partnerIdentity.id, fixture.partner.id, 'm4-close', 'accept',
      { title: 'Closing Matter', responsibleLawyerId: fixture.lawyer.id, billingModel: 'hourly' },
    );
    if (!accepted.ok) throw new Error('The Matter was not created');
    const matterId = (accepted.data as { id: string }).id;
    const second = await prisma.identity.create({ data: { email: `late-${randomUUID()}@lexora.test`, passwordHash: 'hash', fullName: 'Late Lawyer', phone: '+8801700010104' } });
    const late = await prisma.membership.create({
      data: { organizationId: fixture.organization.id, identityId: second.id, emailNormalized: second.email, role: 'lawyer', state: 'active' },
    });

    let assigning: ReturnType<MattersService['assignLawyer']> | undefined;
    await prisma.$transaction(async (tx) => {
      await tx.matter.update({ where: { id: matterId }, data: { state: 'closed' } });
      assigning = matters.assignLawyer(fixture.organization.id, matterId, late.id, { identityId: fixture.partnerIdentity.id, membershipId: fixture.partner.id }, 'm4-late');
      await new Promise((resolve) => setTimeout(resolve, 150));
    });

    expect(await assigning).toMatchObject({ ok: false, code: 'MATTER_CLOSED' });
    expect(await prisma.matterMember.count({ where: { matterId, membershipId: late.id } })).toBe(0);
  });

  it('lets a Managing Partner lead or join a Matter, and nobody of another role', async () => {
    const fixture = await createFixture();
    const { organization, partner, partnerIdentity, intake } = fixture;
    const join = async (role: 'managing_partner' | 'organization_admin' | 'intake_officer' | 'finance_officer', state: 'active' | 'suspended' = 'active') => {
      const email = `${role}-${randomUUID()}@lexora.test`;
      const identity = await prisma.identity.create({ data: { email, passwordHash: 'hash', fullName: 'M4 Colleague', phone: '+8801700010105' } });
      return prisma.membership.create({ data: { organizationId: organization.id, identityId: identity.id, emailNormalized: email, role, state } });
    };
    const accept = (responsibleLawyerId: string) => matters.decideIntake(
      organization.id, intake.id, partnerIdentity.id, partner.id, 'm4-partner-leads', 'accept',
      { title: 'Partner-led Matter', responsibleLawyerId, billingModel: 'hourly' },
    );
    expect(await accept((await join('organization_admin')).id)).toMatchObject({ ok: false, code: 'LAWYER_NOT_FOUND' });
    const accepted = await accept(partner.id);
    expect(accepted).toMatchObject({ ok: true, data: { responsibleLawyerId: partner.id } });
    const matterId = (accepted as { data: { id: string } }).data.id;

    const assign = async (membership: Promise<{ id: string }>) => matters.assignLawyer(organization.id, matterId, (await membership).id, { identityId: partnerIdentity.id, membershipId: partner.id }, 'm4-join');
    expect(await assign(join('managing_partner'))).toMatchObject({ ok: true, data: { alreadyAssigned: false } });
    for (const refused of [join('managing_partner', 'suspended'), join('organization_admin'), join('intake_officer'), join('finance_officer')]) {
      expect(await assign(refused)).toMatchObject({ ok: false, code: 'LAWYER_NOT_FOUND' });
    }
  });
});
