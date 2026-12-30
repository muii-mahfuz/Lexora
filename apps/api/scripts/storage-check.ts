import { StorageService } from '../src/storage/storage.service';

// Overwritten by every run, so checks never pile up.
const KEY = 'checks/storage-check.txt';
const TEXT = 'Lexora storage check';
const size = Buffer.byteLength(TEXT);
const storage = new StorageService();

function expect(condition: boolean, problem: string): void {
  if (!condition) throw new Error(problem);
}

async function check() {
  const upload = await storage.signUpload(KEY, 'text/plain', size);
  const tooLong = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body: `${TEXT} and more` });
  expect(tooLong.status === 403, `A file of the wrong size was answered with ${tooLong.status}, not 403.`);
  const sent = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body: TEXT });
  expect(sent.ok, `The upload failed with ${sent.status}: ${await sent.text()}`);
  expect(await storage.sizeOf(KEY) === size, 'The stored file has the wrong size.');

  const link = await storage.signDownload(KEY, 'check.txt');
  const received = await fetch(link);
  expect(received.ok && await received.text() === TEXT, `The download failed with ${received.status}.`);
  const unsigned = await fetch(link.split('?')[0]!);
  expect(unsigned.status === 403, `A download without a signed link was answered with ${unsigned.status}, not 403.`);
  console.log('File storage works: a test file was uploaded and downloaded through signed links, and access without a link was refused.');
}

/** For the browser test, which uploads from a real page. */
async function links() {
  const upload = await storage.signUpload(KEY, 'text/plain', size);
  console.log(JSON.stringify({ upload, download: await storage.signDownload(KEY, 'check.txt'), text: TEXT }));
}

(process.argv.includes('--links') ? links() : check()).catch((error: unknown) => {
  const refused = error instanceof TypeError || (error as { code?: string }).code === 'ECONNREFUSED';
  console.error(refused ? `Cannot reach file storage at ${process.env.S3_ENDPOINT}. Is \`docker compose up -d\` running?`
    : error instanceof Error ? error.message : 'The storage check failed.');
  process.exitCode = 1;
});
