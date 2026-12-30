import { expect, test, type Page } from '@playwright/test';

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
  await expect(panel.getByText('14 Jan 2027').first()).toBeVisible();
  await panel.getByRole('button', { name: 'Close' }).click();

  await row.getByRole('checkbox', { name: `Done: ${title}` }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(row).toBeVisible();
  await row.getByRole('checkbox').click();
  await page.getByRole('button', { name: /^Done/u }).click();
  await expect(row.getByText(/^Done /u)).toBeVisible();
});

test('a Closed Matter can be read but not changed', async ({ page }) => {
  await signIn(page, 'partner.a@lexora.test', SEED);
  await openMatter(page, CLOSED, 'tasks');
  await expect(page.getByText('This Matter is closed.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Add/u })).toHaveCount(0);
});

for (const theme of ['light', 'dark'] as const) {
  test(`the Matter tabs meet WCAG AA and fit a small phone in ${theme} mode`, async ({ browser }) => {
    const page = await (await browser.newContext({ colorScheme: theme, viewport: { width: 320, height: 640 } })).newPage();
    await signIn(page, 'partner.a@lexora.test', SEED);
    const url = await openMatter(page, 'Savar land partition');
    for (const tab of ['tasks', 'tasks?new=1']) {
      await page.goto(`${url}/${tab}`);
      await page.waitForLoadState('networkidle');
      await expectAccessible(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), tab).toBeLessThanOrEqual(320);
    }
  });
}
