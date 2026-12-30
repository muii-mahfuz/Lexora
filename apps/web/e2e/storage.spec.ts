import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The browser talks to storage directly, so this proves its cross-origin rules as well as the links.
test('a page can upload and download a file through signed links', async ({ page }) => {
  const output = execFileSync('node', ['dist-seed/scripts/storage-check.js', '--links'], { cwd: join(__dirname, '../../api') });
  const { upload, download, text } = JSON.parse(output.toString()) as { upload: { url: string; headers: Record<string, string> }; download: string; text: string };
  await page.goto('/login');
  const status = await page.evaluate(async ({ url, headers, body }) => (await fetch(url, { method: 'PUT', headers, body })).status, { ...upload, body: text });
  expect(status).toBe(200);

  const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate((url) => { window.location.href = url; }, download)]);
  expect(file.suggestedFilename()).toBe('check.txt');
  expect(readFileSync(await file.path(), 'utf8')).toBe(text);
});
