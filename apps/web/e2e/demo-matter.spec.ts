import { expect, test, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

import { person, signIn } from './helpers';

// The demo of the work inside a Matter, step by step as in the README. Needs `pnpm db:seed:demo`.
const firm = '/orgs/11111111-1111-4111-8111-111111111111';
const MATTER = 'Demurrage claim against Karnaphuli Traders';
const run = Date.now().toString(36);
const secret = `Settlement advice ${run}`;
const hearing = `Hearing on interest ${run}`;
const work = `Prepare the hearing bundle ${run}`;

async function as(browser: Browser, email: string): Promise<Page> {
  const page = await person(browser);
  await signIn(page, `${email}@lexora.test`, 'LexoraDevPass1!');
  await page.goto(firm);
  return page;
}

test('a Matter is worked on by a team, and everyone else is kept out', async ({ browser }) => {
  // 1. The lead uploads a document and a second version. The first still opens.
  const lead = await as(browser, 'sadia.rahman');
  await lead.goto(`${firm}/matters`);
  const matter = (await lead.getByRole('main').getByRole('link', { name: MATTER }).filter({ visible: true }).getAttribute('href'))!;
  await lead.goto(`${matter}/documents`);
  const file = (text: string) => ({ name: `${secret}.pdf`, mimeType: 'application/pdf', buffer: Buffer.from(`%PDF-1.7 ${text}`) });
  await lead.getByRole('button', { name: 'Upload' }).click();
  await lead.getByLabel('Choose files').setInputFiles(file('first'));
  await lead.getByLabel('Category').selectOption('correspondence');
  await lead.getByRole('dialog').getByRole('button', { name: 'Upload' }).click();
  await lead.getByRole('row').filter({ hasText: secret }).getByRole('button', { name: secret }).first().click();
  const panel = lead.getByRole('dialog');
  await panel.getByRole('button', { name: 'Add new version' }).click();
  await lead.getByLabel('Choose a file').setInputFiles(file('second'));
  await panel.getByRole('button', { name: 'Add version' }).click();
  await expect(panel.getByText('Version 2, the newest')).toBeVisible();
  const [first] = await Promise.all([lead.waitForEvent('download'), panel.getByRole('button', { name: 'Download version 1' }).click()]);
  expect(readFileSync(await first.path(), 'utf8')).toBe('%PDF-1.7 first');

  // 2. They restrict it, and the second Lawyer no longer sees its name.
  const second = await as(browser, 'lawyer.shared');
  await second.goto(`${matter}/documents`);
  await expect(second.getByRole('row').filter({ hasText: secret })).toBeVisible();
  const document = new URL(lead.url()).search;
  await panel.getByRole('button', { name: 'Change who can open it' }).click();
  await lead.getByRole('radio', { name: /^Restricted/u }).check();
  await lead.getByRole('button', { name: 'Save' }).click();
  await expect(lead.getByText('Document restricted')).toBeVisible();
  for (const path of [`${matter}/documents`, `${matter}/documents${document}`, `${matter}/timeline`, matter]) {
    await second.goto(path);
    await second.waitForLoadState('networkidle');
    await expect(second.locator('h1')).toHaveText(MATTER);
    await expect(second.getByText(secret)).toHaveCount(0);
  }

  // 3. They add a court case with a hearing, which shows in the Calendar.
  await lead.goto(`${matter}/court-dates?new=date`);
  const date = lead.getByRole('dialog');
  await date.getByRole('radio', { name: /^Hearing/u }).check();
  await date.getByLabel('Case', { exact: true }).selectOption('Add a new case');
  await date.getByLabel('Case name').fill(`Karim v. Karnaphuli ${run}`);
  await date.getByLabel('Court', { exact: true }).fill('Admiralty Bench, High Court Division');
  await date.getByLabel('Case number').fill('AS 41/2027');
  await date.getByLabel('What it is about').fill(hearing);
  const inTenDays = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  await date.getByLabel('Day').fill(inTenDays);
  await date.getByLabel('Time').fill('10:30');
  await date.getByRole('button', { name: 'Add hearing' }).click();
  await expect(date).toHaveCount(0);
  await lead.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Calendar' }).click();
  await expect(lead.getByRole('main').getByRole('listitem').filter({ hasText: hearing })).toContainText(MATTER);

  // 4. They give the second Lawyer a task with a checklist.
  await lead.goto(`${matter}/tasks?new=1`);
  const form = lead.getByRole('dialog');
  await form.getByLabel('What needs doing').fill(work);
  await form.getByLabel('Who will do it').selectOption('Farhan Counsel');
  await form.getByLabel('Due on').fill(inTenDays);
  await form.getByLabel('Checklist').fill('Index\nThree copies');
  await form.getByRole('button', { name: 'Add task' }).click();
  await expect(form).toHaveCount(0);

  // 5. The second Lawyer sees the notification, opens the task and mentions the lead in a note.
  await second.reload();
  await second.getByRole('button', { name: /^Notifications, \d+ unread/u }).click();
  await second.getByRole('dialog').getByRole('link').filter({ hasText: work }).click();
  const task = second.getByRole('dialog');
  await expect(task.getByRole('heading', { name: work })).toBeVisible();
  await task.getByRole('checkbox', { name: 'Index' }).click();
  await task.getByLabel('Write a note').pressSequentially(`Index ${run} is ready. @Sadia`);
  await second.getByRole('option', { name: 'Sadia Rahman' }).click();
  await task.getByRole('button', { name: 'Save note' }).click();
  await expect(second.getByText('Sadia Rahman will be told.')).toBeVisible();
  await lead.reload();
  await lead.getByRole('button', { name: /^Notifications, \d+ unread/u }).click();
  await expect(lead.getByRole('dialog').getByRole('link').filter({ hasText: 'mentioned you in a note' }).filter({ hasText: work }).first()).toBeVisible();

  // 6. The Managing Partner follows it all on the timeline and the Overview.
  const partner = await as(browser, 'partner.a');
  await expect(partner.getByRole('heading', { name: 'Next 14 days' })).toBeVisible();
  await partner.goto(`${matter}/timeline`);
  for (const text of [secret, hearing, work, `Index ${run} is ready.`]) await expect(partner.getByRole('listitem').filter({ hasText: text }).first()).toBeVisible();

  // 7. An unassigned Lawyer, an Admin and another firm are kept out of all of it.
  await Promise.all([as(browser, 'imtiaz.khan'), as(browser, 'admin.a'), otherFirm(browser)].map(async (opening) => {
    const outsider = await opening;
    for (const path of ['', '/tasks', '/court-dates', '/documents', `/documents${document}`, '/notes', '/timeline']) {
      await outsider.goto(matter + path);
      await outsider.waitForLoadState('networkidle');
      for (const text of [MATTER, secret, hearing, work]) await expect(outsider.getByText(text)).toHaveCount(0);
    }
    for (const path of ['', '/tasks?view=everyone', '/calendar']) {
      await outsider.goto(firm + path);
      await outsider.waitForLoadState('networkidle');
      for (const text of [MATTER, hearing, work]) await expect(outsider.getByText(text)).toHaveCount(0);
    }
    for (const path of ['', '/tasks', '/cases', '/events', '/documents', '/notes', '/timeline']) {
      const answer = await outsider.request.get(`/api/v1${matter}${path}`);
      expect(answer.status(), path).toBe(403);
    }
  }));
});

async function otherFirm(browser: Browser): Promise<Page> {
  const page = await person(browser);
  await signIn(page, 'partner.b@lexora.test', 'LexoraDevPass1!');
  return page;
}
