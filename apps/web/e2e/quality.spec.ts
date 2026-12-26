import { expect, test } from '@playwright/test';

import { expectAccessible, signIn } from './helpers';

const firm = '/orgs/11111111-1111-4111-8111-111111111111';
const SEED = 'LexoraDevPass1!';
const partnerPages = ['', '/intake', '/intake?new=1', '/intake/13000000-0000-4000-8000-000000000001', '/intake/13000000-0000-4000-8000-000000000002', '/matters', '/clients', '/clients?client=12000000-0000-4000-8000-000000000001', '/members', '/members?new=1', '/members?view=approvals'];

for (const theme of ['light', 'dark'] as const) {
  test(`every page meets WCAG AA in ${theme} mode`, async ({ browser }) => {
    const page = await (await browser.newContext({ colorScheme: theme })).newPage();
    for (const path of ['/login', '/session-ended', '/invitations/accept?token=old', '/nowhere']) {
      await page.goto(path);
      await expectAccessible(page);
    }
    await signIn(page, 'partner.a@lexora.test', SEED);
    for (const path of partnerPages) {
      await page.goto(firm + path);
      await page.waitForLoadState('networkidle');
      await expectAccessible(page);
    }
  });
}

test('the other roles’ first page meets WCAG AA', async ({ browser }) => {
  for (const person of ['admin.a', 'intake.a', 'lawyer.shared', 'finance.a']) {
    const page = await (await browser.newContext()).newPage();
    await signIn(page, `${person}@lexora.test`, SEED);
    await page.waitForLoadState('networkidle');
    await expectAccessible(page);
  }
});

test('no page scrolls sideways on a small phone', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 320, height: 640 } })).newPage();
  await signIn(page, 'partner.a@lexora.test', SEED);
  for (const path of partnerPages) {
    await page.goto(firm + path);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
  }
});

test('the phone menu opens, navigates and closes', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 375, height: 720 } })).newPage();
  await signIn(page, 'partner.a@lexora.test', SEED);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Clients' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Clients');
});

test('search opens from the keyboard and goes to a record', async ({ page }) => {
  await signIn(page, 'partner.a@lexora.test', SEED);
  await expect(page.getByRole('button', { name: 'Search this firm' })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.keyboard.type('bengal');
  // The same name is also an intake request, so ask for the client.
  await page.getByRole('group', { name: 'Clients' }).getByRole('option', { name: 'Bengal Textiles Ltd.' }).click();
  await expect(page.getByRole('dialog', { name: 'Bengal Textiles Ltd.' })).toBeVisible();
});

test('signing in returns to the page that was asked for', async ({ page }) => {
  await page.goto(`${firm}/clients`);
  await expect(page).toHaveURL(/\/session-ended\?next=/u);
  await page.getByLabel('Email').fill('intake.a@lexora.test');
  await page.getByLabel('Password', { exact: true }).fill(SEED);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(new RegExp(`${firm}/clients$`, 'u'));
  await page.getByRole('button', { name: /^Account:/u }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/u);
  await page.goto(`${firm}/clients`);
  await expect(page).toHaveURL(/\/session-ended/u);
});

test('roles without tools yet get a plain explanation', async ({ page }) => {
  await signIn(page, 'finance.a@lexora.test', SEED);
  await expect(page.getByText('Lexora has no tools for this role yet.')).toBeVisible();
});
