import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

import { loadDemoData } from './demo-data';

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data is for local use only.');
  const passwordHash = await argon2.hash(process.env.SEED_DEV_PASSWORD ?? 'LexoraDevPass1!', { type: argon2.argon2id });
  const result = await prisma.$transaction((tx) => loadDemoData(tx, passwordHash), { timeout: 60_000 });
  console.log(result.loaded
    ? `Added demo data: ${result.people} people, ${result.clients} clients, ${result.requests} intake requests and ${result.matters} Matters.`
    : 'The demo data is already there. Nothing was changed.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Demo data could not be added.');
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
