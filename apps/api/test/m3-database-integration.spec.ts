import { randomUUID } from 'node:crypto';

import { PrismaAuthRepository } from '../src/auth/prisma-auth.repository';
import { PrismaSessionRepository } from '../src/auth/prisma-session.repository';
import { ClientsIntakeService } from '../src/clients-intake/clients-intake.service';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { PrismaMembershipRepository } from '../src/members/prisma-membership.repository';

const dbUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb('M3 PostgreSQL integration & concurrency', () => {
  let prisma: PrismaService;
  let authRepo: PrismaAuthRepository;
  let sessionRepo: PrismaSessionRepository;
  let membershipRepo: PrismaMembershipRepository;
  let intakeService: ClientsIntakeService;

  const firmA = '11111111-1111-4111-8111-111111111111';
  const memIntakeA = '11000000-0000-4000-8000-000000000003';
  const idIntakeA = '10000000-0000-4000-8000-000000000003';
  const clientPadmaB = '22000000-0000-4000-8000-000000000001';

  beforeAll(async () => {
    process.env.DATABASE_URL = dbUrl;
    prisma = new PrismaService();
    await prisma.$connect();
    authRepo = new PrismaAuthRepository(prisma);
    sessionRepo = new PrismaSessionRepository(prisma);
    membershipRepo = new PrismaMembershipRepository(prisma);
    intakeService = new ClientsIntakeService(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('prevents linking a Firm A intake request to a Firm B client via composite FK', async () => {
    await expect(
      prisma.intakeRequest.create({
        data: {
          organizationId: firmA,
          clientId: clientPadmaB,
          applicantName: 'Cross Firm Attempt',
          applicantEmail: 'cross@example.test',
          summary: 'Should be rejected by DB composite foreign key',
          source: 'staff',
          state: 'submitted',
        },
      }),
    ).rejects.toThrow();
  });

  it('enforces append-only audit_log at the database level', async () => {
    const row = await prisma.auditLog.create({
      data: {
        organizationId: firmA,
        actorId: idIntakeA,
        action: 'test.append_only',
        targetType: 'test',
        targetId: randomUUID(),
        metadata: {},
      },
    });

    await expect(
      prisma.auditLog.update({
        where: { id: row.id },
        data: { action: 'mutated' },
      }),
    ).rejects.toThrow(/append-only/i);

    await expect(
      prisma.auditLog.delete({
        where: { id: row.id },
      }),
    ).rejects.toThrow(/append-only/i);
  });

  it('serializes concurrent failed logins and locks on the 5th failure', async () => {
    const email = `lockout-${randomUUID()}@lexora.test`;
    const identity = await prisma.identity.create({
      data: {
        email,
        passwordHash: 'hash',
        fullName: 'Lockout Test',
        phone: '+8801700009999',
      },
    });

    const now = new Date('2026-12-25T12:00:00.000Z');
    const lockMs = 15 * 60 * 1000;

    await Promise.all(
      Array.from({ length: 5 }, () =>
        authRepo.registerFailedLogin(identity.id, now, 5, lockMs),
      ),
    );

    const updated = await prisma.identity.findUnique({
      where: { id: identity.id },
    });
    expect(updated?.failedLogins).toBe(5);
    expect(updated?.lockedUntil?.toISOString()).toBe(
      new Date(now.getTime() + lockMs).toISOString(),
    );
  });

  it('does not revive a revoked session on stale updateLastSeen', async () => {
    const email = `session-${randomUUID()}@lexora.test`;
    const identity = await prisma.identity.create({
      data: {
        email,
        passwordHash: 'hash',
        fullName: 'Session Test',
        phone: '+8801700008888',
      },
    });

    const now = new Date('2026-12-25T12:00:00.000Z');
    const expires = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const session = await sessionRepo.createSession(identity.id, expires, now);

    await sessionRepo.revokeSession(session.id, now);
    await sessionRepo.updateLastSeen(
      session.id,
      new Date(now.getTime() + 1000),
      new Date(expires.getTime() + 1000),
    );

    const reloaded = await sessionRepo.findSessionById(session.id);
    expect(reloaded?.revokedAt).not.toBeNull();
    expect(reloaded?.expiresAt.toISOString()).toBe(expires.toISOString());
  });

  it('allows exactly one winner under concurrent invitation redemption', async () => {
    const email = `invitee-${randomUUID()}@lexora.test`;
    const identity = await prisma.identity.create({
      data: {
        email,
        passwordHash: 'hash',
        fullName: 'Invitee Test',
        phone: '+8801700007777',
        emailVerifiedAt: new Date(),
      },
    });
    const membership = await prisma.membership.create({
      data: {
        organizationId: firmA,
        emailNormalized: email,
        role: 'lawyer',
        state: 'invited',
      },
    });
    const tokenHash = `hash-${randomUUID()}`;
    await prisma.invitation.create({
      data: {
        organizationId: firmA,
        membershipId: membership.id,
        emailNormalized: email,
        proposedRole: 'lawyer',
        tokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        status: 'sent',
      },
    });

    const results = await Promise.all([
      membershipRepo.redeemInvitationAtomically({
        tokenHash,
        identityId: identity.id,
        verifiedEmail: email,
        now: new Date(),
      }),
      membershipRepo.redeemInvitationAtomically({
        tokenHash,
        identityId: identity.id,
        verifiedEmail: email,
        now: new Date(),
      }),
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toHaveLength(1);
  });

  it('prevents suspending the last active Organization Admin', async () => {
    const org = await prisma.organization.create({
      data: { name: `Solo Org ${randomUUID()}` },
    });
    const admin = await prisma.membership.create({
      data: {
        organizationId: org.id,
        emailNormalized: `admin-${randomUUID()}@lexora.test`,
        role: 'organization_admin',
        state: 'active',
        activatedAt: new Date(),
      },
    });

    const res = await membershipRepo.suspendMembershipSafely(org.id, admin.id);
    expect(res).toEqual({ ok: false, reason: 'last_active_admin' });
  });

  it('runs full same-firm intake -> conflict check -> conflict result flow without cross-firm leaks', async () => {
    const clientRes = await intakeService.createClient(firmA, {
      type: 'company',
      name: 'Padma Holdings Ltd.',
      email: `padma-${randomUUID()}@lexora.test`,
    });
    expect(clientRes.ok).toBe(true);
    if (!clientRes.ok) return;

    const intakeRes = await intakeService.createIntakeRequest(firmA, memIntakeA, {
      clientId: clientRes.data.id,
      applicantName: 'Padma Holdings Ltd.',
      applicantEmail: `padma-app-${randomUUID()}@lexora.test`,
      summary: 'New advisory matter for English normalization check.',
      parties: [
        { name: 'rahman and co', kind: 'opposing' },
      ],
    });
    expect(intakeRes.ok).toBe(true);
    if (!intakeRes.ok) return;

    const checkRes = await intakeService.runConflictCheck(firmA, intakeRes.data.id);
    expect(checkRes.ok).toBe(true);
    if (!checkRes.ok) return;
    expect(checkRes.data.state).toBe('conflict_check');

    // Should match Firm A's "Rahman & Co." but never Firm B's client "Padma Holdings Ltd."
    const foreignMatch = checkRes.data.matches.find(
      (m) => m.referenceId === clientPadmaB,
    );
    expect(foreignMatch).toBeUndefined();
    const rahmanMatch = checkRes.data.matches.find((m) =>
      m.name.toLowerCase().includes('rahman'),
    );
    expect(rahmanMatch).toBeDefined();

    const recordRes = await intakeService.recordConflictResult(
      firmA,
      idIntakeA,
      memIntakeA,
      intakeRes.data.id,
      {
        result: 'potential_conflict',
        notes: 'Matched existing Firm A client Rahman & Co.',
      },
    );
    expect(recordRes.ok).toBe(true);
    if (!recordRes.ok) return;
    expect(recordRes.data.state).toBe('awaiting_approval');

    const audit = await prisma.auditLog.findFirst({
      where: {
        organizationId: firmA,
        targetId: intakeRes.data.id,
        action: 'intake.conflict_result_recorded',
      },
    });
    expect(audit).not.toBeNull();

    // Recording a conflict result a second time must be rejected.
    const repeatRes = await intakeService.recordConflictResult(
      firmA,
      idIntakeA,
      memIntakeA,
      intakeRes.data.id,
      {
        result: 'clear',
        notes: 'Attempted overwrite after decision queue handoff.',
      },
    );
    expect(repeatRes).toEqual({
      ok: false,
      code: 'INVALID_STATE',
      message: 'Cannot record conflict result when request is awaiting_approval',
    });
  });

  it('rejects two active invitations for the same organization and email via partial unique index', async () => {
    const email = `dup-invite-${randomUUID()}@lexora.test`;
    const membership = await prisma.membership.create({
      data: {
        organizationId: firmA,
        emailNormalized: email,
        role: 'lawyer',
        state: 'invited',
      },
    });

    await prisma.invitation.create({
      data: {
        organizationId: firmA,
        membershipId: membership.id,
        emailNormalized: email,
        proposedRole: 'lawyer',
        tokenHash: `tok-1-${randomUUID()}`,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        status: 'sent',
      },
    });

    await expect(
      prisma.invitation.create({
        data: {
          organizationId: firmA,
          membershipId: membership.id,
          emailNormalized: email,
          proposedRole: 'lawyer',
          tokenHash: `tok-2-${randomUUID()}`,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          status: 'awaiting_approval',
        },
      }),
    ).rejects.toThrow();
  });

  it('returns NOT_FOUND when reading another firm client or intake request', async () => {
    const clientRead = await intakeService.getClientById(firmA, clientPadmaB);
    expect(clientRead).toEqual({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Client not found',
    });

    const intakeB = '23000000-0000-4000-8000-000000000001';
    const intakeRead = await intakeService.getIntakeRequestById(firmA, intakeB);
    expect(intakeRead).toEqual({
      ok: false,
      code: 'NOT_FOUND',
      message: 'Intake request not found',
    });
  });
});
