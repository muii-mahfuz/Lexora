import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

import { expectAccessible, signIn } from './helpers';

// Work inside the demo firm's Matters. Each test uses names of its own, so it can run again on the same data.
const firm = '/orgs/11111111-1111-4111-8111-111111111111';
const SEED = 'LexoraDevPass1!';
const unique = (name: string) => `${name} ${Date.now().toString(36)}`;

async function openMatter(page: Page, title: string, tab?: string): Promise<string> {
  await page.goto(`${firm}/matters?view=${title === CLOSED ? 'closed' : 'open'}`);
  const link = page.getByRole('main').getByRole('link', { name: title }).filter({ visible: true });
  const url = `${await link.getAttribute('href')}${tab ? `/${tab}` : ''}`;
  await page.goto(url);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  return url;
}
const CLOSED = 'Estate lease renewal and boundary';

test('a lawyer adds a task, ticks its steps, finishes it and takes that back', async ({ page }) => {
  const title = unique('Collect the land deeds');
  await signIn(page, 'lawyer.shared@lexora.test', SEED);
  await page.goto('/firms');
  await openMatter(page, 'Savar land partition');
  await page.getByRole('navigation', { name: 'Matter' }).getByRole('link', { name: 'Tasks' }).click();
  await page.getByRole('button', { name: 'Add task' }).click();

  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: 'Add task' }).click();
  await expect(form.getByText('Choose who will do it.')).toBeVisible();
  await expect(form.getByLabel('What needs doing')).toBeFocused();
  await form.getByLabel('What needs doing').fill(title);
  await form.getByLabel('Who will do it').selectOption({ index: 1 });
  await form.getByLabel('Due on').fill('2026-01-15');
  await form.getByLabel('Priority').selectOption('urgent');
  await form.getByLabel('Checklist').fill('Visit the land office\nCopy the records');
  await form.getByRole('button', { name: 'Add task' }).click();

  const row = page.getByRole('list', { name: 'Tasks' }).getByRole('listitem').filter({ hasText: title });
  await expect(row.getByText(/^Overdue \d+ days$/u)).toBeVisible();
  await expect(row.getByText('Urgent priority')).toBeVisible();

  await row.getByRole('button', { name: title }).click();
  const panel = page.getByRole('dialog');
  await panel.getByRole('checkbox', { name: 'Visit the land office' }).click();
  await expect(panel.getByText('1 of 2 done')).toBeVisible();
  await panel.getByLabel('Add a step').fill('Send them to the client');
  await panel.getByRole('button', { name: 'Add' }).click();
  await expect(panel.getByText('1 of 3 done')).toBeVisible();
  await expectAccessible(page);
  await panel.getByRole('button', { name: 'Edit task' }).click();
  await page.getByRole('dialog').getByLabel('Due on').fill('2027-01-14');
  await page.getByRole('dialog').getByRole('button', { name: 'Save task' }).click();
  await expect(panel.getByText('14 Jan 2027', { exact: false }).first()).toBeVisible();
  await panel.getByRole('button', { name: 'Close' }).click();

  await row.getByRole('checkbox', { name: `Done: ${title}` }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row).toBeVisible();
  await row.getByRole('checkbox').click();
  await page.getByRole('button', { name: /^Done/u }).click();
  await expect(row.getByText(/^Done /u)).toBeVisible();
});

test('a lawyer adds a case together with its first hearing, then records how it went', async ({ page }) => {
  const title = unique('First hearing');
  const courtCase = unique('Yasmin v. Hossain');
  await signIn(page, 'lawyer.shared@lexora.test', SEED);
  await page.goto('/firms');
  await openMatter(page, 'Savar land partition', 'court-dates');
  await page.getByRole('button', { name: 'Add date' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('radio', { name: /^Hearing/u }).check();
  await form.getByLabel('Case', { exact: true }).selectOption('');
  await form.getByLabel('What it is about').fill(title);
  await form.getByLabel('Day').fill('2020-01-14');
  await form.getByLabel('Time').fill('10:30');
  await form.getByRole('button', { name: 'Add hearing' }).click();
  await expect(form.getByText('A hearing needs a case.', { exact: false })).toBeVisible();
  await form.getByLabel('Case', { exact: true }).selectOption('Add a new case');
  await form.getByLabel('Case name').fill(courtCase);
  await form.getByLabel('Court', { exact: true }).fill('Savar Assistant Judge Court');
  await form.getByLabel('Case number').fill('TS 12/2027');
  await expectAccessible(page);
  await form.getByRole('button', { name: 'Add hearing' }).click();

  const day = page.getByRole('region', { name: /^Tuesday 14 January 2020/u });
  const row = day.getByRole('listitem').filter({ hasText: title });
  await expect(row).toContainText('10:30 am');
  await expect(row).toContainText('How did it go?');
  await expect(page.getByRole('region', { name: 'Cases' }).getByText(courtCase)).toBeVisible();
  await row.getByRole('button', { name: title }).click();
  const status = page.getByRole('dialog').getByLabel('Status');
  await status.selectOption('cancelled');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(status).toHaveValue('scheduled');
  await status.selectOption('completed');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: /^Past/u }).click();
  await expect(row).toContainText('Completed');
});

test('a lawyer uploads documents, adds a new version and downloads both', async ({ page }) => {
  const name = unique('Sale deed');
  const pdf = (text: string) => ({ name: `${name}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from(`%PDF-1.7 ${text}`) });
  await signIn(page, 'lawyer.shared@lexora.test', SEED);
  await page.goto('/firms');
  await openMatter(page, 'Savar land partition', 'documents');
  await page.getByRole('button', { name: 'Upload' }).click();
  const panel = page.getByRole('dialog');
  await expect(panel.getByText('Up to 25 MB each.', { exact: false })).toBeVisible();
  await panel.getByLabel('Choose files').setInputFiles([pdf('first'), { name: 'run.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') }]);
  const files = panel.getByRole('list', { name: 'Chosen files' });
  await expect(files.getByText('This type cannot be uploaded.', { exact: false })).toBeVisible();
  await expectAccessible(page);
  await panel.getByRole('button', { name: 'Remove run.exe' }).click();
  await panel.getByLabel('Category').selectOption('evidence');
  await panel.getByLabel('Tags').fill('land, 2019');

  // The connection to storage fails once.
  await page.route('**/uploads/**', (route) => route.request().method() === 'PUT' ? route.abort() : route.fallback(), { times: 1 });
  await panel.getByRole('button', { name: 'Upload' }).click();
  await expect(files.getByText('The file did not reach storage.', { exact: false })).toBeVisible();
  await files.getByRole('button', { name: 'Retry' }).click();
  await expect(panel).toHaveCount(0);

  const row = page.getByRole('row').filter({ hasText: name });
  await expect(row).toContainText('land, 2019');
  await row.getByRole('button', { name, exact: false }).first().click();
  await panel.getByRole('button', { name: 'Add new version' }).click();
  await page.getByLabel('Choose a file').setInputFiles(pdf('second'));
  await page.getByRole('dialog').getByRole('button', { name: 'Add version' }).click();
  await expect(panel.getByText('Version 2, the newest')).toBeVisible();
  await expectAccessible(page);
  await panel.getByRole('button', { name: 'Edit details' }).click();
  await page.getByLabel('Tags').fill('land, 2019, certified');
  await page.getByRole('button', { name: 'Save details' }).click();
  await panel.getByRole('button', { name: 'Edit details' }).click();
  await expect(page.getByLabel('Tags')).toHaveValue('land, 2019, certified');
  await page.getByRole('button', { name: 'Cancel' }).click();
  for (const [version, text] of [[2, 'second'], [1, 'first']] as const) {
    const [download] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: `Download version ${version}` }).click()]);
    expect(download.suggestedFilename()).toBe(`${name} (version ${version}).pdf`);
    expect(readFileSync(await download.path(), 'utf8')).toBe(`%PDF-1.7 ${text}`);
  }
});

test('a note keeps its text on another tab, and a note on a task shows in both places', async ({ page }) => {
  const text = unique('The clerk wants two copies');
  await signIn(page, 'lawyer.shared@lexora.test', SEED);
  await page.goto('/firms');
  await openMatter(page, 'Savar land partition', 'notes');
  await expect(page.getByText('Internal', { exact: true })).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Matter' });
  await page.getByLabel('Write a note').fill(text);
  await tabs.getByRole('link', { name: 'Documents' }).click();
  await expect(page.getByLabel('Write a note')).toHaveCount(0);
  await tabs.getByRole('link', { name: 'Notes' }).click();
  await expect(page.getByLabel('Write a note')).toHaveValue(text);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain(text);
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('list', { name: 'Notes' }).getByText(text)).toBeVisible();
  await expect(page.getByLabel('Write a note')).toHaveValue('');

  const task = unique('Copy the petition');
  await tabs.getByRole('link', { name: 'Tasks' }).click();
  await page.getByRole('button', { name: 'Add task' }).click();
  await page.getByLabel('What needs doing').fill(task);
  await page.getByLabel('Who will do it').selectOption({ index: 1 });
  await page.getByLabel('Due on').fill('2027-01-15');
  await page.getByRole('dialog').getByRole('button', { name: 'Add task' }).click();
  await page.getByRole('list', { name: 'Tasks' }).getByRole('button', { name: task }).click();
  await page.getByRole('dialog').getByLabel('Write a note').fill('Use the stamped one');
  await page.getByRole('dialog').getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('dialog').getByRole('list', { name: 'Notes' })).toContainText('Use the stamped one');
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await tabs.getByRole('link', { name: 'Notes' }).click();
  await page.getByRole('link', { name: task }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: task })).toBeVisible();
});

test('an upload that ends on another tab does not pull the reader back', async ({ page }) => {
  const name = unique('Slow scan');
  await signIn(page, 'lawyer.shared@lexora.test', SEED);
  await page.goto('/firms');
  await openMatter(page, 'Savar land partition', 'notes');
  await page.getByRole('navigation', { name: 'Matter' }).getByRole('link', { name: 'Documents' }).click();
  await page.getByRole('button', { name: 'Upload' }).click();
  await page.getByLabel('Choose files').setInputFiles({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from('slow') });
  await page.getByLabel('Category').selectOption('other');
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/uploads/**', async (route) => { if (route.request().method() === 'PUT') await held; await route.fallback(); });
  await page.getByRole('dialog').getByRole('button', { name: 'Upload' }).click();
  await expect(page.getByRole('progressbar')).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Write a note')).toBeVisible();
  release();
  await expect(page.getByText('Document added')).toBeVisible();
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toMatch(/\/notes$/u);
});

test('a note saved before the list has loaded is shown', async ({ page }) => {
  const text = unique('Written early');
  await signIn(page, 'lawyer.shared@lexora.test', SEED);
  await page.goto('/firms');
  const url = await openMatter(page, 'Demurrage claim against Karnaphuli Traders', 'tasks');
  let first = true;
  await page.route('**/notes', async (route) => {
    if (route.request().method() !== 'GET' || !first) return route.fallback();
    first = false; // The first list never arrives.
  });
  await page.goto(url);
  await page.getByRole('list', { name: 'Tasks' }).getByRole('button', { name: 'Draft the reply to the written statement' }).click();
  const panel = page.getByRole('dialog');
  await panel.getByLabel('Write a note').fill(text);
  await panel.getByRole('button', { name: 'Save note' }).click();
  await expect(panel.getByRole('list', { name: 'Notes' }).getByText(text)).toBeVisible();
});

test('a lawyer who is not on the Matter is kept out of every part of it', async ({ browser }) => {
  const sadia = await (await browser.newContext()).newPage();
  await signIn(sadia, 'sadia.rahman@lexora.test', SEED);
  const url = await openMatter(sadia, 'Demurrage claim against Karnaphuli Traders', 'documents');
  await expect(sadia.getByRole('row').filter({ hasText: 'Statement of claim' })).toBeVisible();

  const imtiaz = await (await browser.newContext()).newPage();
  await signIn(imtiaz, 'imtiaz.khan@lexora.test', SEED);
  await imtiaz.goto(`${firm}/matters`);
  await expect(imtiaz.getByRole('heading', { level: 1 })).toHaveText('Matters');
  await expect(imtiaz.getByText('Demurrage claim', { exact: false })).toHaveCount(0);
  const matter = url.replace(/\/documents$/u, '');
  for (const tab of ['', '/tasks', '/court-dates', '/documents', '/notes', '/timeline']) {
    await imtiaz.goto(matter + tab);
    await expect(imtiaz.getByText('You do not have access')).toBeVisible();
    await expect(imtiaz.getByText('Karnaphuli', { exact: false })).toHaveCount(0);
  }
});

test('a Closed Matter can be read but not changed', async ({ page }) => {
  await signIn(page, 'partner.a@lexora.test', SEED);
  await openMatter(page, CLOSED, 'tasks');
  await expect(page.getByText('This Matter is closed.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add/u })).toHaveCount(0);
});

test('a completed court date from a Closed Matter remains on the Calendar', async ({ page }) => {
  const title = 'Compromise recorded by the court';
  await signIn(page, 'partner.a@lexora.test', SEED);
  await openMatter(page, CLOSED, 'court-dates');
  await page.getByRole('button', { name: 'Past' }).click();

  const event = page.getByRole('main').getByRole('listitem').filter({ hasText: title });
  const startsAt = await event.locator('time').getAttribute('datetime');
  if (!startsAt) throw new Error('The completed court date has no timestamp.');
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(startsAt));
  const year = parts.find((item) => item.type === 'year')?.value;
  const month = parts.find((item) => item.type === 'month')?.value;
  const date = parts.find((item) => item.type === 'day')?.value;
  if (!year || !month || !date) throw new Error('Could not read the court date in Dhaka time.');
  const day = `${year}-${month}-${date}`;

  await page.goto(`${firm}/calendar?from=${day}`);
  const calendarEvent = page.getByRole('main').getByRole('listitem').filter({ hasText: title });
  await expect(calendarEvent).toContainText(CLOSED);
  await expect(calendarEvent).toContainText('Completed');
});

for (const theme of ['light', 'dark'] as const) {
  test(`the Matter tabs meet WCAG AA and fit a small phone in ${theme} mode`, async ({ browser }) => {
    const page = await (await browser.newContext({ colorScheme: theme, viewport: { width: 320, height: 640 } })).newPage();
    await signIn(page, 'partner.a@lexora.test', SEED);
    const url = await openMatter(page, 'Savar land partition');
    for (const tab of ['tasks', 'tasks?new=1', 'court-dates', 'court-dates?new=case', 'court-dates?new=date', 'documents', 'documents?new=1', 'documents?view=archived', 'notes', 'timeline', '']) {
      await page.goto(`${url}/${tab}`);
      await page.waitForLoadState('networkidle');
      await expectAccessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(320);
    }
  });
}
