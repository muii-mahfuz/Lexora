import { PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';

import { normalizeEnglishName } from '../src/clients-intake/name-normalizer';

const prisma = new PrismaClient();

// Fixed UUIDs so repeated seed runs are deterministic and idempotent.
// Development/test-only data — never real client information.
export const SEED_IDS = {
  // Development operator. Belongs to no firm.
  idOperator: '90000000-0000-4000-8000-000000000001',

  firmA: '11111111-1111-4111-8111-111111111111',
  firmB: '22222222-2222-4222-8222-222222222222',

  idAdminA: '10000000-0000-4000-8000-000000000001',
  idPartnerA: '10000000-0000-4000-8000-000000000002',
  idIntakeA: '10000000-0000-4000-8000-000000000003',
  idLawyerShared: '10000000-0000-4000-8000-000000000004',
  idFinanceA: '10000000-0000-4000-8000-000000000005',
  idAdminB: '20000000-0000-4000-8000-000000000001',
  idPartnerB: '20000000-0000-4000-8000-000000000002',
  idIntakeB: '20000000-0000-4000-8000-000000000003',

  memAdminA: '11000000-0000-4000-8000-000000000001',
  memPartnerA: '11000000-0000-4000-8000-000000000002',
  memIntakeA: '11000000-0000-4000-8000-000000000003',
  memLawyerA: '11000000-0000-4000-8000-000000000004',
  memFinanceA: '11000000-0000-4000-8000-000000000005',

  memAdminB: '21000000-0000-4000-8000-000000000001',
  memPartnerB: '21000000-0000-4000-8000-000000000002',
  memIntakeB: '21000000-0000-4000-8000-000000000003',
  memLawyerB: '21000000-0000-4000-8000-000000000004',

  clientRahmanA: '12000000-0000-4000-8000-000000000001',
  clientBengalA: '12000000-0000-4000-8000-000000000002',
  clientPadmaB: '22000000-0000-4000-8000-000000000001',
  clientRahmanB: '22000000-0000-4000-8000-000000000002',

  intakeSubmittedA: '13000000-0000-4000-8000-000000000001',
  intakeAwaitingApprovalA: '13000000-0000-4000-8000-000000000002',
  intakeConflictB: '23000000-0000-4000-8000-000000000001',

  partyA1: '14000000-0000-4000-8000-000000000001',
  partyA2: '14000000-0000-4000-8000-000000000002',
  partyA3: '14000000-0000-4000-8000-000000000003',
  partyB1: '24000000-0000-4000-8000-000000000001',
} as const;

const DEV_PASSWORD = process.env.SEED_DEV_PASSWORD ?? 'LexoraDevPass1!';

async function main() {
  const now = new Date('2026-12-25T00:00:00.000Z');
  const passwordHash = await argon2.hash(DEV_PASSWORD, { type: argon2.argon2id });

  // 1. Two isolated organizations
  await prisma.organization.upsert({
    where: { id: SEED_IDS.firmA },
    update: {},
    create: {
      id: SEED_IDS.firmA,
      name: 'Dhaka Legal Associates',
      currency: 'BDT',
    },
  });

  await prisma.organization.upsert({
    where: { id: SEED_IDS.firmB },
    update: {},
    create: {
      id: SEED_IDS.firmB,
      name: 'Chattogram Chambers',
      currency: 'BDT',
    },
  });

  // 2. Global identities (one shared lawyer across both firms)
  const identities = [
    { id: SEED_IDS.idOperator, email: 'operator@lexora.test', fullName: 'Demo Operator', phone: '+8801700000999' },
    { id: SEED_IDS.idAdminA, email: 'admin.a@lexora.test', fullName: 'Amina Admin', phone: '+8801700000001' },
    { id: SEED_IDS.idPartnerA, email: 'partner.a@lexora.test', fullName: 'Tariq Partner', phone: '+8801700000002' },
    { id: SEED_IDS.idIntakeA, email: 'intake.a@lexora.test', fullName: 'Nadia Intake', phone: '+8801700000003' },
    { id: SEED_IDS.idLawyerShared, email: 'lawyer.shared@lexora.test', fullName: 'Farhan Counsel', phone: '+8801700000004' },
    { id: SEED_IDS.idFinanceA, email: 'finance.a@lexora.test', fullName: 'Salma Finance', phone: '+8801700000005' },
    { id: SEED_IDS.idAdminB, email: 'admin.b@lexora.test', fullName: 'Kamal Admin', phone: '+8801700000101' },
    { id: SEED_IDS.idPartnerB, email: 'partner.b@lexora.test', fullName: 'Rina Partner', phone: '+8801700000102' },
    { id: SEED_IDS.idIntakeB, email: 'intake.b@lexora.test', fullName: 'Imran Intake', phone: '+8801700000103' },
  ];

  for (const person of identities) {
    await prisma.identity.upsert({
      where: { id: person.id },
      update: {},
      create: {
        id: person.id,
        email: person.email,
        passwordHash,
        fullName: person.fullName,
        phone: person.phone,
        emailVerifiedAt: now,
      },
    });
  }

  // 3. Memberships (scoped per organization)
  const memberships: Array<{
    id: string;
    organizationId: string;
    identityId: string;
    emailNormalized: string;
    role: Role;
  }> = [
    { id: SEED_IDS.memAdminA, organizationId: SEED_IDS.firmA, identityId: SEED_IDS.idAdminA, emailNormalized: 'admin.a@lexora.test', role: Role.organization_admin },
    { id: SEED_IDS.memPartnerA, organizationId: SEED_IDS.firmA, identityId: SEED_IDS.idPartnerA, emailNormalized: 'partner.a@lexora.test', role: Role.managing_partner },
    { id: SEED_IDS.memIntakeA, organizationId: SEED_IDS.firmA, identityId: SEED_IDS.idIntakeA, emailNormalized: 'intake.a@lexora.test', role: Role.intake_officer },
    { id: SEED_IDS.memLawyerA, organizationId: SEED_IDS.firmA, identityId: SEED_IDS.idLawyerShared, emailNormalized: 'lawyer.shared@lexora.test', role: Role.lawyer },
    { id: SEED_IDS.memFinanceA, organizationId: SEED_IDS.firmA, identityId: SEED_IDS.idFinanceA, emailNormalized: 'finance.a@lexora.test', role: Role.finance_officer },

    { id: SEED_IDS.memAdminB, organizationId: SEED_IDS.firmB, identityId: SEED_IDS.idAdminB, emailNormalized: 'admin.b@lexora.test', role: Role.organization_admin },
    { id: SEED_IDS.memPartnerB, organizationId: SEED_IDS.firmB, identityId: SEED_IDS.idPartnerB, emailNormalized: 'partner.b@lexora.test', role: Role.managing_partner },
    { id: SEED_IDS.memIntakeB, organizationId: SEED_IDS.firmB, identityId: SEED_IDS.idIntakeB, emailNormalized: 'intake.b@lexora.test', role: Role.intake_officer },
    { id: SEED_IDS.memLawyerB, organizationId: SEED_IDS.firmB, identityId: SEED_IDS.idLawyerShared, emailNormalized: 'lawyer.shared@lexora.test', role: Role.lawyer },
  ];

  for (const membership of memberships) {
    await prisma.membership.upsert({
      where: { id: membership.id },
      update: {},
      create: {
        id: membership.id,
        organizationId: membership.organizationId,
        identityId: membership.identityId,
        emailNormalized: membership.emailNormalized,
        role: membership.role,
        state: 'active',
        activatedAt: now,
      },
    });
  }

  // 4. Clients (overlapping names across firms to verify tenant isolation)
  const clients = [
    {
      id: SEED_IDS.clientRahmanA,
      organizationId: SEED_IDS.firmA,
      type: 'company' as const,
      name: 'Rahman & Co.',
      email: 'contact@rahman-co.test',
      phone: '+8801800000001',
      status: 'active' as const,
    },
    {
      id: SEED_IDS.clientBengalA,
      organizationId: SEED_IDS.firmA,
      type: 'company' as const,
      name: 'Bengal Textiles Ltd.',
      email: 'legal@bengal-textiles.test',
      phone: '+8801800000002',
      status: 'prospective' as const,
    },
    {
      id: SEED_IDS.clientPadmaB,
      organizationId: SEED_IDS.firmB,
      type: 'company' as const,
      name: 'Padma Holdings Ltd.',
      email: 'legal@padma-holdings.test',
      phone: '+8801800000101',
      status: 'active' as const,
    },
    {
      id: SEED_IDS.clientRahmanB,
      organizationId: SEED_IDS.firmB,
      type: 'company' as const,
      name: 'Rahman and Co',
      email: 'other-firm@rahman-co.test',
      phone: '+8801800000102',
      status: 'active' as const,
    },
  ];

  for (const client of clients) {
    await prisma.client.upsert({
      where: { id: client.id },
      update: {},
      create: {
        ...client,
        nameNormalized: normalizeEnglishName(client.name),
      },
    });
  }

  // 5. Intake requests (submitted + awaiting_approval handoff for M4)
  await prisma.intakeRequest.upsert({
    where: { id: SEED_IDS.intakeSubmittedA },
    update: {},
    create: {
      id: SEED_IDS.intakeSubmittedA,
      organizationId: SEED_IDS.firmA,
      clientId: SEED_IDS.clientBengalA,
      applicantName: 'Bengal Textiles Ltd.',
      applicantEmail: 'legal@bengal-textiles.test',
      summary: 'Commercial supply agreement review with distributor.',
      source: 'staff',
      state: 'submitted',
      submittedById: SEED_IDS.memIntakeA,
    },
  });

  await prisma.intakeRequest.upsert({
    where: { id: SEED_IDS.intakeAwaitingApprovalA },
    update: {},
    create: {
      id: SEED_IDS.intakeAwaitingApprovalA,
      organizationId: SEED_IDS.firmA,
      clientId: SEED_IDS.clientRahmanA,
      applicantName: 'Rahman & Co.',
      applicantEmail: 'contact@rahman-co.test',
      summary: 'Shareholder dispute advisory — ready for Managing Partner decision.',
      source: 'staff',
      state: 'awaiting_approval',
      submittedById: SEED_IDS.memIntakeA,
      conflictResult: 'clear',
      conflictNotes: 'Checked same-firm clients and parties; no opposing interest found.',
      checkedById: SEED_IDS.memIntakeA,
      checkedAt: now,
    },
  });

  await prisma.intakeRequest.upsert({
    where: { id: SEED_IDS.intakeConflictB },
    update: {},
    create: {
      id: SEED_IDS.intakeConflictB,
      organizationId: SEED_IDS.firmB,
      clientId: SEED_IDS.clientPadmaB,
      applicantName: 'Padma Holdings Ltd.',
      applicantEmail: 'legal@padma-holdings.test',
      summary: 'Real estate lease dispute in Chattogram.',
      source: 'staff',
      state: 'submitted',
      submittedById: SEED_IDS.memIntakeB,
    },
  });

  // 6. Parties linked to intake requests
  const parties = [
    { id: SEED_IDS.partyA1, organizationId: SEED_IDS.firmA, intakeRequestId: SEED_IDS.intakeSubmittedA, name: 'Bengal Textiles Ltd.', kind: 'client' as const },
    { id: SEED_IDS.partyA2, organizationId: SEED_IDS.firmA, intakeRequestId: SEED_IDS.intakeSubmittedA, name: 'Rahman & Co', kind: 'opposing' as const },
    { id: SEED_IDS.partyA3, organizationId: SEED_IDS.firmA, intakeRequestId: SEED_IDS.intakeAwaitingApprovalA, name: 'Rahman & Co.', kind: 'client' as const },
    { id: SEED_IDS.partyB1, organizationId: SEED_IDS.firmB, intakeRequestId: SEED_IDS.intakeConflictB, name: 'Padma Holdings Ltd.', kind: 'client' as const },
  ];

  for (const party of parties) {
    await prisma.party.upsert({
      where: { id: party.id },
      update: {},
      create: {
        ...party,
        nameNormalized: normalizeEnglishName(party.name),
      },
    });
  }

  console.log('Seeded two firms (Dhaka Legal Associates, Chattogram Chambers) successfully.');
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

