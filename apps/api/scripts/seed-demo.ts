import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

import { StorageService } from '../src/storage/storage.service';
import { loadDemoData } from './demo-data';
import { loadDemoLinks } from './demo-links';
import { loadDemoWork } from './demo-work';

const prisma = new PrismaClient();
const storage = new StorageService();

async function store(organizationId: string, mime: string, bytes: Buffer): Promise<string> {
  const key = storage.newKey(organizationId);
  const { url, headers } = await storage.signUpload(key, mime, bytes.length);
  const answer = await fetch(url, { method: 'PUT', headers, body: new Uint8Array(bytes) })
    .catch(() => { throw new Error(`Cannot reach file storage at ${process.env.S3_ENDPOINT}. Run \`docker compose up -d\`, then this command again.`); });
  if (!answer.ok) throw new Error(`File storage refused a demo file with ${answer.status}. Run \`pnpm storage:check\` to see why.`);
  return key;
}

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data is for local use only.');
  const passwordHash = await argon2.hash(process.env.SEED_DEV_PASSWORD ?? 'LexoraDevPass1!', { type: argon2.argon2id });
  const result = await prisma.$transaction((tx) => loadDemoData(tx, passwordHash), { timeout: 60_000 });
  console.log(result.loaded
    ? `Added demo data: ${result.people} people, ${result.clients} clients, ${result.requests} intake requests and ${result.matters} Matters.`
    : 'The demo people, clients and Matters are already there.');
  const work = await prisma.$transaction((tx) => loadDemoWork(tx, store), { timeout: 60_000 });
  console.log(work.loaded
    ? `Added work to the demo Matters: ${work.tasks} tasks, ${work.dates} court dates, ${work.documents} documents and ${work.notes} notes.`
    : 'The work in the demo Matters is already there.');
  const links = await prisma.$transaction((tx) => loadDemoLinks(tx, store), { timeout: 60_000 });
  console.log(links.loaded
    ? 'Added a restricted and an archived document, a mention and unread notifications.'
    : 'The restricted document, mention and notifications are already there.');
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Demo data could not be added.');
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
