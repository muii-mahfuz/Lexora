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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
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
