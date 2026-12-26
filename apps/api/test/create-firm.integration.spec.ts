import { randomUUID } from 'node:crypto';

import { LocalInvitationDelivery } from '../src/invitations/invitation-delivery';
import { InvitationsService } from '../src/invitations/invitations.service';
import { PasswordService } from '../src/auth/password.service';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { createFirm } from '../src/organizations/create-firm';

const dbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb('Operator firm setup', () => {
  let prisma: PrismaService;
  let invitations: InvitationsService;

  const input = () => {
    const suffix = randomUUID();
    return { name: `Setup Firm ${suffix}`, adminEmail: ` Admin-${suffix}@Lexora.test `, requestId: 'setup' };
  };
  const run = (value: Parameters<typeof createFirm>[1], now?: Date) => prisma.$transaction((tx) => createFirm(tx, value, now));
  const accept = (token: string) =>
    invitations.accept({ token, fullName: 'First Admin', phone: '+8801700000000', password: 'FirstAdminPass1!' }, null, 'accept');

  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    prisma = new PrismaService();
    await prisma.$connect();
    invitations = new InvitationsService(prisma, new PasswordService(), new LocalInvitationDelivery());
  });
  afterAll(async () => { await prisma.$disconnect(); });

  it('invites the first Admin without giving access before acceptance', async () => {
    const firm = await run(input());
    const before = await prisma.membership.findMany({ where: { organizationId: firm.organizationId } });
    expect(before).toHaveLength(1);
    expect(before[0]).toMatchObject({ state: 'invited', identityId: null, role: 'organization_admin' });
    expect(await prisma.roleApproval.findFirst({ where: { organizationId: firm.organizationId } }))
      .toMatchObject({ decision: 'approved', byOperator: true, requesterId: null, approverId: null });
    const stored = await prisma.invitation.findUnique({ where: { id: firm.invitationId } });
    expect(stored?.tokenHash).not.toBe(firm.token);
    const actions = await prisma.auditLog.findMany({ where: { organizationId: firm.organizationId }, select: { action: true } });
    expect(actions.map((row) => row.action).sort()).toEqual(['invitation.approved', 'invitation.created', 'organization.created']);

    await expect(accept(firm.token)).resolves.toMatchObject({ organizationId: firm.organizationId, role: 'organization_admin' });
    expect(await prisma.membership.findFirst({ where: { organizationId: firm.organizationId } })).toMatchObject({ state: 'active' });
    await expect(accept(firm.token)).rejects.toMatchObject({ status: 404 });
  });

  it('replaces an unused first link, even after it expires, but not once the Admin joined', async () => {
    const value = input();
    const first = await run(value, new Date(Date.now() - 80 * 60 * 60 * 1000));
    await expect(accept(first.token)).rejects.toMatchObject({ status: 404 });
    const second = await run(value);
    expect(second).toMatchObject({ reissued: true, organizationId: first.organizationId, invitationId: first.invitationId });
    await accept(second.token);
    await expect(run(value)).rejects.toThrow('already exists');
  });

  it('creates one firm when the command runs twice at once', async () => {
    const value = input();
    await Promise.all([run(value), run(value)]);
    expect(await prisma.organization.count({ where: { name: value.name } })).toBe(1);
  });

  it('refuses another email for an existing firm and an operator inviting themselves', async () => {
    const value = input();
    await run(value);
    await expect(run({ ...value, adminEmail: `other-${randomUUID()}@lexora.test` })).rejects.toThrow('already exists');
    const operator = await prisma.identity.create({
      data: { email: `operator-${randomUUID()}@lexora.test`, passwordHash: 'hash', fullName: 'Operator', phone: '+8801700000000' },
    });
    await expect(run({ ...input(), adminEmail: operator.email, operatorIdentityId: operator.id })).rejects.toThrow('own Admin role');
  });

  it('writes nothing for invalid input or an unknown operator', async () => {
    const value = input();
    await expect(run({ ...value, adminEmail: 'not-an-email' })).rejects.toThrow('valid Admin email');
    await expect(run({ ...value, currency: 'taka' })).rejects.toThrow('three-letter');
    await expect(run({ ...value, operatorIdentityId: randomUUID() })).rejects.toThrow('not found');
    expect(await prisma.organization.count({ where: { name: value.name } })).toBe(0);
  });
});
