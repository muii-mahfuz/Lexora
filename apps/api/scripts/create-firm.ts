import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { createFirm } from '../src/organizations/create-firm';

const prisma = new PrismaClient();

async function main() {
  const args = process.argv.slice(2).filter((value) => value !== '--');
  const [name, adminEmail, currency] = args;
  if (!name || !adminEmail || args.length > 3) {
    throw new Error('Usage: pnpm firm:create "<firm name>" <admin-email> [currency]');
  }
  const operatorIdentityId = process.env.LEXORA_OPERATOR_IDENTITY_ID || undefined;
  const firm = await prisma.$transaction((tx) =>
    createFirm(tx, { name, adminEmail, currency, operatorIdentityId, requestId: randomUUID() }));
  const webOrigin = process.env.LEXORA_WEB_ORIGIN ?? 'https://localhost:3000';
  console.log(firm.reissued
    ? `Firm "${firm.name}" (${firm.organizationId}) already exists. The previous Admin link no longer works.`
    : `Created firm "${firm.name}" (${firm.organizationId}).`);
  if (!operatorIdentityId) console.log('LEXORA_OPERATOR_IDENTITY_ID is not set, so the audit log records no operator name.');
  console.log(`Deliver this one-time Admin link to ${firm.adminEmail} before ${firm.expiresAt.toISOString()}: ${webOrigin}/invitations/accept?token=${encodeURIComponent(firm.token)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Firm setup failed.');
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
