import { PrismaClient } from '@prisma/client';

import { normalizeEnglishName } from '../src/clients-intake/name-normalizer';

const prisma = new PrismaClient();

// Stored conflict-check names must follow the current rule, or older records stop matching.
async function main() {
  let changed = 0;
  for (const row of await prisma.client.findMany({ select: { id: true, name: true, nameNormalized: true } })) {
    const nameNormalized = normalizeEnglishName(row.name);
    if (nameNormalized === row.nameNormalized) continue;
    await prisma.client.update({ where: { id: row.id }, data: { nameNormalized } });
    changed += 1;
  }
  for (const row of await prisma.party.findMany({ select: { id: true, name: true, nameNormalized: true } })) {
    const nameNormalized = normalizeEnglishName(row.name);
    if (nameNormalized === row.nameNormalized) continue;
    await prisma.party.update({ where: { id: row.id }, data: { nameNormalized } });
    changed += 1;
  }
  console.log(`Updated ${changed} stored name(s).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Name update failed.');
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
