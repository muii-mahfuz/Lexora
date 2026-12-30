import type { Role } from '@lexora/shared';
import { randomUUID } from 'node:crypto';

import { AccessGuard } from '../../src/access/access-guard';
import type { Actor } from '../../src/access/access-policy';
import { PrismaService } from '../../src/common/prisma/prisma.service';

export const testDatabaseUrl = process.env.TEST_DATABASE_URL;
export const describeWithDatabase = testDatabaseUrl ? describe : describe.skip;

/** A request made by this person. The real guard reads it, so tests cover access as well as the feature. */
export interface TestRequest { as: Actor | null }

export interface MatterWorld {
  prisma: PrismaService;
  guard: AccessGuard;
  orgId: string;
  matterId: string;
  /** Another Matter of the same firm, led by the same lawyer. */
  siblingId: string;
  partner: Actor;
  /** Responsible for the Matter. */
  lead: Actor;
  /** Also on the Matter's team. */
  teammate: Actor;
  /** A lawyer of the firm who is not on the Matter. */
  outsider: Actor;
  admin: Actor;
  /** A Managing Partner of another firm. */
  stranger: Actor;
  as: (actor: Actor | null) => TestRequest;
  setState: (state: 'open' | 'on_hold' | 'closed') => Promise<void>;
}

export async function matterWorld(): Promise<MatterWorld> {
  process.env.DATABASE_URL = testDatabaseUrl;
  const prisma = new PrismaService();
  await prisma.$connect();

  const firm = async () => (await prisma.organization.create({ data: { name: `World ${randomUUID()}` } })).id;
  const person = async (organizationId: string, role: Role, fullName: string): Promise<Actor> => {
    const email = `world-${randomUUID()}@lexora.test`;
    const identity = await prisma.identity.create({ data: { email, passwordHash: 'hash', fullName, phone: '+8801700000000' } });
    const membership = await prisma.membership.create({ data: { organizationId, identityId: identity.id, emailNormalized: email, role, state: 'active' } });
    return { identityId: identity.id, organizationId, membershipId: membership.id, state: 'active', role };
  };
  const matter = async (organizationId: string, team: Actor[]) => {
    const client = await prisma.client.create({ data: { organizationId, type: 'company', name: 'World Client', nameNormalized: 'world client', status: 'active' } });
    const intake = await prisma.intakeRequest.create({
      data: { organizationId, clientId: client.id, applicantName: client.name, applicantEmail: 'client@lexora.test', summary: 'World test request.', source: 'staff', state: 'accepted' },
    });
    const row = await prisma.matter.create({
      data: {
        organizationId, number: `W-${randomUUID()}`, title: 'World Matter', clientId: client.id, intakeRequestId: intake.id,
        responsibleLawyerId: team[0]!.membershipId, billingModel: 'hourly',
        members: { create: team.map(({ membershipId }) => ({ membershipId })) },
      },
    });
    return row.id;
  };

  const orgId = await firm();
  const [partner, lead, teammate, outsider, admin] = [
    await person(orgId, 'managing_partner', 'Pia Partner'),
    await person(orgId, 'lawyer', 'Lina Lead'),
    await person(orgId, 'lawyer', 'Tomal Teammate'),
    await person(orgId, 'lawyer', 'Omar Outsider'),
    await person(orgId, 'organization_admin', 'Amena Admin'),
  ];
  const stranger = await person(await firm(), 'managing_partner', 'Sadia Stranger');
  const matterId = await matter(orgId, [lead, teammate]);
  const siblingId = await matter(orgId, [lead]);

  const guard = new AccessGuard({
    // As the real resolver does, it gives an actor only for a firm the person belongs to.
    resolve: async (request, organizationId) => {
      const { as } = request as TestRequest;
      return { sessionIdentityId: as?.identityId ?? null, actor: as?.organizationId === organizationId ? as : null, requestId: 'test' };
    },
  }, prisma);

  return {
    prisma, guard, orgId, matterId, siblingId, partner, lead, teammate, outsider, admin, stranger,
    as: (actor) => ({ as: actor }),
    setState: async (state) => { await prisma.matter.update({ where: { id: matterId }, data: { state } }); },
  };
}

/** Everyone who must be kept out of the Matter, and the answer they get. */
export function shutOut(world: MatterWorld): Array<[string, TestRequest, number]> {
  return [
    ['nobody signed in', world.as(null), 401],
    ['an unassigned lawyer', world.as(world.outsider), 403],
    ['an Organization Admin', world.as(world.admin), 403],
    ['another firm', world.as(world.stranger), 403],
  ];
}

/** Runs one call as each of them and checks that all are refused. */
export async function expectShutOut(world: MatterWorld, call: (request: TestRequest) => Promise<unknown>): Promise<void> {
  for (const [who, request, status] of shutOut(world)) {
    const outcome = await call(request).then(() => 'allowed', (error: { status?: number }) => error.status);
    expect({ who, outcome }).toEqual({ who, outcome: status });
  }
}
