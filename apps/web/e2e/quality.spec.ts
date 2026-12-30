import { expect, test } from '@playwright/test';

import { expectAccessible, signIn } from './helpers';

const firm = '/orgs/11111111-1111-4111-8111-111111111111';
const SEED = 'LexoraDevPass1!';
const partnerPages = ['', '/intake', '/intake?new=1', '/intake/13000000-0000-4000-8000-000000000001', '/intake/13000000-0000-4000-8000-000000000002', '/matters', '/clients', '/clients?client=12000000-0000-4000-8000-000000000001', '/members', '/members?new=1', '/members?view=approvals', '/tasks', '/tasks?view=everyone', '/calendar', '/calendar?kind=hearing&mine=1&from=2020-01-01'];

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
    await page.goto(`${firm}/matters`);
    await page.getByRole('row').getByRole('link').first().click();
    await expect(page.getByRole('heading', { name: 'Team' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectAccessible(page);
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

test('the phone tab bar moves between sections and the account menu signs out', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 375, height: 720 } })).newPage();
  await signIn(page, 'partner.a@lexora.test', SEED);
  const tabs = page.getByRole('navigation', { name: 'Main' });
  await tabs.getByRole('link', { name: 'Tasks' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
  await expect(tabs.getByRole('link', { name: 'Tasks' })).toHaveAttribute('aria-current', 'page');
  // A phone has room for five places, so the rest open from More.
  await tabs.getByRole('button', { name: /^More/u }).click();
  await page.getByRole('menuitem', { name: 'Clients' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Clients');
  await expect(tabs.getByRole('button', { name: 'More, now in Clients' })).toBeVisible();
  await page.getByRole('button', { name: /^Account:/u }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/u);
});

test('a half-written decision survives a look at another record', async ({ page }) => {
  await signIn(page, 'partner.a@lexora.test', SEED);
  await page.goto(`${firm}/intake?view=awaiting_approval`);
  await page.getByRole('row').getByRole('link').first().click();
  await page.getByRole('radio', { name: /^Reject/u }).check();
  // An empty reason is explained, and the cursor goes to the field that needs it.
  await page.getByRole('button', { name: 'Reject request' }).click();
  await expect(page.getByLabel('Reason for rejecting')).toBeFocused();
  await page.getByLabel('Reason for rejecting').fill('Outside our practice areas.');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Clients' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Clients');
  await page.goBack();
  await expect(page.getByLabel('Reason for rejecting')).toHaveValue('Outside our practice areas.');
  // Text is held in memory only, never in browser storage.
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain('practice areas');
});

test('a request can start from the client’s own record', async ({ page }) => {
  await signIn(page, 'intake.a@lexora.test', SEED);
  await page.goto(`${firm}/clients?client=12000000-0000-4000-8000-000000000001`);
  await page.getByRole('link', { name: 'New request for this client' }).click();
  await expect(page.getByRole('dialog').getByLabel('Applicant')).toHaveValue('Rahman & Co.');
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

test('an invitation leads with the firm, and Lexora has its icons', async ({ browser }) => {
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, 'admin.a@lexora.test', SEED);
  const email = `brand-${Date.now()}@lexora.test`;
  await admin.goto(`${firm}/members?new=1`);
  const dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Role').selectOption('lawyer');
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(dialog).toBeHidden();

  const guest = await (await browser.newContext()).newPage();
  const response = await guest.request.get(`/api/v1/dev/inbox/invitations?email=${encodeURIComponent(email)}`);
  const [message] = await response.json() as Array<{ organizationName: string; url: string }>;
  expect(message?.organizationName).toBeTruthy();
  const name = message!.organizationName;
  await guest.goto(message!.url);
  await expect(guest.getByRole('heading', { name: 'Join the firm' })).toBeVisible();
  await expect(guest.getByRole('main').getByText(name, { exact: true })).toBeVisible();
  await expect(guest.getByText('Sent with')).toBeVisible();
  await expectAccessible(guest);

  for (const path of ['/favicon.ico', '/icon.svg', '/apple-icon.png', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/manifest.webmanifest']) {
    expect((await guest.request.get(path)).status(), path).toBe(200);
  }
});

test('a Matter keeps its number and title in view, and a Managing Partner can join it', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 375, height: 600 } })).newPage();
  await signIn(page, 'partner.a@lexora.test', SEED);
  await page.goto(`${firm}/matters`);
  await page.getByRole('main').getByRole('list').getByRole('link').first().click();
  const add = page.getByRole('button', { name: 'Add to team' });
  await add.scrollIntoViewIfNeeded();
  const title = await page.getByRole('heading', { level: 1 }).innerText();
  await page.mouse.wheel(0, 2000);
  await expect(page.getByRole('heading', { level: 1 })).not.toBeInViewport();
  await expect(page.getByText(/^LEX-MAT-/u).first()).toBeInViewport();
  await expect(page.locator('[data-matter-bar]').getByText(title)).toBeInViewport();
  await add.click();
  await expect(page.getByRole('dialog').getByRole('option', { name: 'Tariq Partner (Managing Partner)' })).toBeAttached();
});

test('a Matter recovers after a failed refresh', async ({ page }) => {
  await signIn(page, 'partner.a@lexora.test', SEED);
  await page.goto(`${firm}/matters`);
  await page.getByRole('row').getByRole('link').first().click();
  await page.getByRole('button', { name: 'Add to team' }).click();
  const bar = page.locator('[data-matter-bar]');
  const title = await page.getByRole('heading', { level: 1, includeHidden: true }).innerText();
  const detail = new RegExp(`/api/v1/.*/matters/[^/]+$`, 'u');
  await page.route(detail, (route) => route.abort());
  await page.route(/\/matters\/[^/]+\/members$/u, (route) => route.fulfill({ status: 201, json: {} }));
  await page.getByRole('dialog').getByRole('combobox').selectOption({ index: 1 });
  await page.getByRole('dialog').getByRole('button', { name: 'Add to team' }).click();
  const retry = page.getByRole('button', { name: 'Try again' });
  await expect(retry).toBeVisible({ timeout: 30_000 });
  await page.unroute(detail);
  await retry.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(bar.getByText(title)).toHaveCount(0);
});
