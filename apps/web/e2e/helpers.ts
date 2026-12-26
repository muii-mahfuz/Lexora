import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Browser, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const api = join(__dirname, '../../api');
export const PASSWORD = 'BrowserTestPass1!';
export const OPERATOR = '90000000-0000-4000-8000-000000000001';

/** Runs a built operator command and returns the one-time link it prints. */
export function operatorLink(script: string, ...args: string[]): string {
  const output = execFileSync('node', [`dist-seed/scripts/${script}.js`, ...args], {
    cwd: api,
    env: { ...process.env, LEXORA_OPERATOR_IDENTITY_ID: OPERATOR, LEXORA_WEB_ORIGIN: 'https://localhost:3000' },
  }).toString();
  const link = /https:\/\/\S+token=\S+/u.exec(output)?.[0];
  if (!link) throw new Error(`No link in: ${output}`);
  return link;
}

export async function person(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/u);
}

export async function joinFirm(page: Page, link: string, fullName: string, email: string) {
  await page.goto(link);
  await page.getByLabel('Full name').fill(fullName);
  await page.getByLabel('Phone').fill('+8801700000000');
  await page.getByLabel('Create a password').fill(PASSWORD);
  await page.getByRole('button', { name: /^Join / }).click();
  await page.getByRole('link', { name: 'Continue to sign in' }).click();
  await signIn(page, email);
}

export async function mailedLink(page: Page, email: string): Promise<string> {
  const response = await page.request.get(`/api/v1/dev/inbox/invitations?email=${encodeURIComponent(email)}`);
  const messages = await response.json() as Array<{ url: string }>;
  if (!messages[0]) throw new Error(`No invitation for ${email}`);
  return messages[0].url;
}

export async function expectAccessible(page: Page) {
  // Let entrances finish, or half-faded text is measured as low contrast.
  await page.waitForTimeout(700);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(' ')).join(' | ')}`)).toEqual([]);
}
