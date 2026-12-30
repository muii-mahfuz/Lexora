import { expect, test, type Browser, type Page } from '@playwright/test';

import { expectAccessible, person, signIn } from './helpers';

// What ties the work together: restricted documents, notifications, the timeline, Calendar, My tasks and Overview.
// Each test uses names of its own, so it can run again on the same data.
const firm = '/orgs/11111111-1111-4111-8111-111111111111';
const SEED = 'LexoraDevPass1!';
const DEMURRAGE = 'Demurrage claim against Karnaphuli Traders'; // Led by Sadia, with the shared lawyer on the team.
const unique = (name: string) => `${name} ${Date.now().toString(36)}`;

async function as(browser: Browser, email: string): Promise<Page> {
  const page = await person(browser);
  await signIn(page, `${email}@lexora.test`, SEED);
  await page.goto('/firms');
  return page;
}

async function openMatter(page: Page, title: string, tab = ''): Promise<string> {
  await page.goto(`${firm}/matters`);
  const url = await page.getByRole('main').getByRole('link', { name: title }).filter({ visible: true }).getAttribute('href');
  await page.goto(url + tab);
  await expect(page.locator('h1')).toHaveText(title); // Also behind an open panel.
  return url!;
}

test('the lead restricts a document, lets one person in, archives it and brings it back', async ({ browser }) => {
  const name = unique('Settlement limits');
  const sadia = await as(browser, 'sadia.rahman');
  await openMatter(sadia, DEMURRAGE, '/documents');
  await sadia.getByRole('button', { name: 'Upload' }).click();
  await sadia.getByLabel('Choose files').setInputFiles({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from('nine days at least') });
  await sadia.getByLabel('Category').selectOption('correspondence');
  await sadia.getByRole('dialog').getByRole('button', { name: 'Upload' }).click();
  await expect(sadia.getByText('Document added')).toBeVisible();

  const shared = await as(browser, 'lawyer.shared');
  await openMatter(shared, DEMURRAGE, '/documents');
  const seenByShared = shared.getByRole('row').filter({ hasText: name });
  await expect(seenByShared).toBeVisible();
  await seenByShared.getByRole('button', { name }).first().click();
  await expect(shared.getByRole('dialog').getByText('Everyone on the Matter')).toBeVisible();
  await expect(shared.getByRole('button', { name: 'Change who can open it' })).toHaveCount(0);
  await expect(shared.getByRole('button', { name: 'Archive document' })).toHaveCount(0);

  const row = sadia.getByRole('row').filter({ hasText: name });
  await row.getByRole('button', { name }).first().click();
  await sadia.getByRole('button', { name: 'Change who can open it' }).click();
  await sadia.getByRole('radio', { name: /^Restricted/u }).check();
  await expectAccessible(sadia);
  await sadia.getByRole('button', { name: 'Save' }).click();
  await expect(sadia.getByRole('dialog').getByText('Restricted', { exact: true })).toBeVisible();
  await shared.goto(shared.url());
  await expect(shared.getByRole('row').filter({ hasText: 'Statement of claim' })).toBeVisible();
  await expect(shared.getByText(name)).toHaveCount(0);
  await shared.getByRole('searchbox').fill(name);
  await expect(shared.getByText('No documents match')).toBeVisible();

  await sadia.getByRole('button', { name: 'Change who can open it' }).click();
  await sadia.getByRole('checkbox').first().check();
  await sadia.getByRole('button', { name: 'Save' }).click();
  await expect(sadia.getByRole('button', { name: 'Archive document' })).toBeVisible();
  await shared.reload();
  await expect(shared.getByRole('dialog').getByRole('heading', { name })).toBeVisible();

  await sadia.getByRole('button', { name: 'Archive document' }).click();
  await sadia.getByRole('alertdialog').getByRole('button', { name: 'Archive document' }).click();
  await expect(row).toHaveCount(0);
  await sadia.getByRole('button', { name: /^Archived/u }).click();
  await row.getByRole('button', { name }).first().click();
  await expect(sadia.getByRole('button', { name: 'Edit details' })).toHaveCount(0);
  await sadia.getByRole('button', { name: 'Restore document' }).click();
  await expect(sadia.getByRole('button', { name: 'Edit details' })).toBeVisible();
});

test('a task and a mention reach the person as notifications that lead to them', async ({ browser }) => {
  const title = unique('Check the berth log');
  const sadia = await as(browser, 'sadia.rahman');
  await openMatter(sadia, DEMURRAGE, '/tasks?new=1');
  const form = sadia.getByRole('dialog');
  await form.getByLabel('What needs doing').fill(title);
  await form.getByLabel('Who will do it').selectOption('Farhan Counsel');
  await form.getByLabel('Due on').fill('2027-03-01');
  await form.getByRole('button', { name: 'Add task' }).click();
  await expect(sadia.getByText('Task added')).toBeVisible();

  const farhan = await as(browser, 'lawyer.shared');
  await farhan.goto(`${firm}/matters`);
  await farhan.getByRole('button', { name: /^Notifications, \d+ unread/u }).click();
  const news = farhan.getByRole('dialog').getByRole('list', { name: 'Notifications' }).getByRole('link').filter({ hasText: title });
  await expect(news).toContainText('Unread');
  await expectAccessible(farhan);
  await news.click();
  const panel = farhan.getByRole('dialog');
  await expect(panel.getByRole('heading', { name: title })).toBeVisible();

  const note = panel.getByLabel('Write a note');
  await note.pressSequentially('Checked. @sad');
  const people = panel.getByRole('listbox', { name: 'People you can mention' });
  await expect(people.getByRole('option', { name: 'Sadia Rahman' })).toBeVisible();
  await expectAccessible(farhan);
  await note.press('Escape');
  await expect(people).toHaveCount(0);
  await note.pressSequentially('i');
  await note.press('Enter');
  await expect(note).toHaveValue('Checked. @Sadia Rahman ');
  await note.pressSequentially('it was free from day two.');
  await panel.getByRole('button', { name: 'Save note' }).click();
  await expect(farhan.getByText('Sadia Rahman will be told.')).toBeVisible();

  await sadia.reload();
  await sadia.getByRole('button', { name: /^Notifications, \d+ unread/u }).click();
  await sadia.getByRole('link').filter({ hasText: 'Farhan Counsel mentioned you in a note' }).filter({ hasText: title }).click();
  const chosen = sadia.getByRole('list', { name: 'Notes' }).locator('[aria-current]');
  await expect(chosen).toContainText('it was free from day two.');
  await sadia.getByRole('button', { name: /^Notifications/u }).click();
  if (await sadia.getByRole('button', { name: 'Mark all as read' }).isVisible()) await sadia.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(sadia.getByRole('dialog').getByText('No unread notifications')).toBeVisible();
});

test('the timeline shows what happened and opens it, without naming a restricted document', async ({ browser }) => {
  const name = unique('Private advice');
  const sadia = await as(browser, 'sadia.rahman');
  const url = await openMatter(sadia, DEMURRAGE, '/documents?new=1');
  await sadia.getByLabel('Choose files').setInputFiles({ name: `${name}.txt`, mimeType: 'text/plain', buffer: Buffer.from('private') });
  await sadia.getByLabel('Category').selectOption('other');
  await sadia.getByRole('dialog').getByRole('button', { name: 'Upload' }).click();
  await sadia.getByRole('row').filter({ hasText: name }).getByRole('button', { name }).first().click();
  await sadia.getByRole('button', { name: 'Change who can open it' }).click();
  await sadia.getByRole('radio', { name: /^Restricted/u }).check();
  await sadia.getByRole('button', { name: 'Save' }).click();
  await expect(sadia.getByText('Document restricted')).toBeVisible();

  await sadia.goto(`${url}/timeline`);
  const entry = sadia.getByRole('listitem').filter({ hasText: name });
  await expect(entry).toContainText('Document added by Sadia Rahman');
  await expectAccessible(sadia);
  await sadia.getByRole('button', { name: 'Notes', exact: true }).click();
  await expect(entry).toHaveCount(0);
  await sadia.getByRole('button', { name: 'Everything' }).click();
  await entry.getByRole('link').click();
  await expect(sadia.getByRole('dialog').getByRole('heading', { name })).toBeVisible();

  const farhan = await as(browser, 'lawyer.shared');
  // Newest first, so its entry would be among the first rows. Wait for rows, or an empty page would pass.
  for (const [tab, loaded] of [
    ['', farhan.getByText(/ by (Sadia Rahman|Farhan Counsel)/u)],
    ['/timeline', farhan.getByRole('region', { name: /\d{4}/u })],
    ['/documents', farhan.getByRole('row').filter({ hasText: 'Statement of claim' })],
  ] as const) {
    await farhan.goto(url + tab);
    await expect(loaded.first()).toBeVisible();
    await expect(farhan.getByText(name)).toHaveCount(0);
  }
});

test('a note with a name in it is not saved until the name is known', async ({ browser }) => {
  const sadia = await as(browser, 'sadia.rahman');
  await sadia.route(/\/notes\/people$/u, (route) => route.abort());
  await openMatter(sadia, DEMURRAGE, '/notes');
  const note = sadia.getByLabel('Write a note');
  const text = `@Farhan Counsel ${unique('please check')}`;
  await note.fill(text);
  await sadia.getByRole('button', { name: 'Save note' }).click();
  await expect(sadia.getByRole('main').getByRole('alert')).toBeVisible({ timeout: 20_000 });
  await expect(note).toHaveValue(text);
  await sadia.unroute(/\/notes\/people$/u);
  await sadia.getByRole('button', { name: 'Save note' }).click();
  await expect(sadia.getByText('Farhan Counsel will be told.')).toBeVisible();
});
