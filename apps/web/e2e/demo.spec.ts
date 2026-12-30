import { expect, test } from '@playwright/test';

import { joinFirm, mailedLink, operatorLink, person, signIn } from './helpers';

const run = Date.now();
const mail = (name: string) => `${name}.${run}@lexora.test`;
const firmName = `Browser Test Chambers ${run}`;

test('a firm is set up, takes a request, checks it and opens a Matter', async ({ browser }) => {
  // 1. The operator creates the firm and the first Admin joins.
  const admin = await person(browser);
  await joinFirm(admin, operatorLink('create-firm', firmName, mail('admin')), 'Amena Admin', mail('admin'));
  await expect(admin.getByRole('heading', { level: 1 })).toHaveText('Nothing is waiting for you');
  const firmUrl = new URL(admin.url()).pathname;

  // 2. The Admin invites staff. A Managing Partner waits for a second person.
  const main = admin.getByRole('navigation', { name: 'Main' });
  await main.getByRole('link', { name: 'People' }).click();
  for (const [name, role] of [['partner', 'managing_partner'], ['lawyer', 'lawyer'], ['other', 'lawyer'], ['intake', 'intake_officer']] as const) {
    await admin.getByRole('button', { name: 'Invite' }).click();
    const dialog = admin.getByRole('dialog');
    await dialog.getByLabel('Email').fill(mail(name));
    await dialog.getByLabel('Role').selectOption(role);
    await dialog.getByRole('button', { name: role === 'managing_partner' ? 'Ask for approval' : 'Send invitation' }).click();
    await expect(dialog).toBeHidden();
  }
  await admin.getByRole('button', { name: /^Approvals/u }).click();
  await expect(admin.getByText('Someone else has to approve this')).toBeVisible();
  await expect(admin.getByRole('button', { name: 'Approve' })).toHaveCount(0);

  const invitations = await admin.evaluate(async (path) => (await fetch(`/api/v1${path}/invitations`)).json(), firmUrl) as Array<{ id: string; email: string }>;
  const partnerInvitation = invitations.find((row) => row.email === mail('partner'))!;
  const partner = await person(browser);
  await joinFirm(partner, operatorLink('approve-invitation', partnerInvitation.id), 'Parveen Partner', mail('partner'));
  const lawyer = await person(browser);
  await joinFirm(lawyer, await mailedLink(admin, mail('lawyer')), 'Liton Lawyer', mail('lawyer'));
  const other = await person(browser);
  await joinFirm(other, await mailedLink(admin, mail('other')), 'Omar Other', mail('other'));
  const intake = await person(browser);
  await joinFirm(intake, await mailedLink(admin, mail('intake')), 'Ishrat Intake', mail('intake'));

  // 3. The Intake Officer records a request with a new client, then checks it.
  await intake.goto(`${firmUrl}/intake`);
  await intake.getByRole('button', { name: 'New request' }).click();
  const panel = intake.getByRole('dialog');
  await panel.getByRole('button', { name: 'Add a new client' }).click();
  await panel.getByLabel('Name').fill('করিম ট্রেডার্স');
  await panel.getByLabel('Email').fill('karim@client.test');
  await panel.getByRole('button', { name: 'Add client and continue' }).click();
  await panel.getByRole('button', { name: 'Continue' }).click();
  await expect(panel.getByText('Summary must be at least 5 characters.')).toBeVisible();
  await panel.getByLabel('Summary').fill('Unpaid invoices for cotton yarn.');
  await panel.getByRole('button', { name: 'Continue' }).click();
  await panel.getByLabel('Party 2 name').fill('Delta Mills Ltd.');
  await panel.getByRole('button', { name: 'Record request' }).click();
  await expect(intake.getByRole('heading', { level: 1 })).toHaveText('করিম ট্রেডার্স');
  const requestUrl = intake.url();
  await intake.getByRole('button', { name: 'Search for conflicts' }).click();
  await expect(intake.getByText('No other client or party in this firm has any of these names.')).toBeVisible();

  // Nothing is chosen for the officer, and an empty form explains itself.
  await expect(intake.getByRole('radio', { name: /^Clear/u })).not.toBeChecked();
  await intake.getByRole('button', { name: 'Record result' }).click();
  await expect(intake.getByText('Choose Clear or Potential conflict.')).toBeVisible();
  await intake.getByRole('radio', { name: /^Potential conflict/u }).check();
  await intake.getByLabel('Notes').fill('Delta Mills once consulted a partner here.');
  await intake.getByRole('button', { name: 'Record result' }).click();
  await expect(intake.getByRole('heading', { name: 'With a Managing Partner' })).toBeVisible();

  // 4. The Managing Partner decides. A potential conflict needs a reason.
  await partner.reload();
  await expect(partner.getByRole('heading', { level: 1 })).toHaveText('1 thing needs you');
  await partner.getByRole('list', { name: 'Waiting for you' }).getByRole('link').click();
  await partner.getByRole('radio', { name: /^Accept/u }).check();
  await partner.getByLabel('Matter title').fill('Yarn payment recovery');
  await partner.getByLabel('Responsible lawyer').selectOption({ label: 'Liton Lawyer' });
  await partner.getByLabel('Billing').selectOption('hourly');
  await partner.getByRole('button', { name: 'Accept and open Matter' }).click();
  await expect(partner.getByText('Say why the firm can act despite the potential conflict.')).toBeVisible();
  await partner.getByLabel('Reason for accepting').fill('The consultation was unrelated and is closed.');
  await partner.getByRole('button', { name: 'Accept and open Matter' }).click();
  await expect(partner.getByText(/^LEX-MAT-\d{4}-001$/u)).toBeVisible();
  await partner.getByRole('link', { name: 'Open Matter' }).click();
  await expect(partner.getByRole('heading', { level: 1 })).toHaveText('Yarn payment recovery');
  const matterUrl = partner.url();

  // 5. The assigned Lawyer sees it at once. Others are kept out.
  await lawyer.reload();
  await expect(lawyer.getByRole('heading', { level: 1 })).toHaveText('Nothing is waiting for you');
  await lawyer.getByRole('link', { name: /Yarn payment recovery/u }).click();
  await expect(lawyer.getByText('Responsible lawyer')).toBeVisible();
  for (const outsider of [other, admin, intake]) {
    await outsider.goto(matterUrl);
    await expect(outsider.getByText('You do not have access')).toBeVisible();
    await expect(outsider.getByText('Yarn payment recovery')).toHaveCount(0);
  }
  await other.goto(requestUrl);
  await expect(other.getByText('You do not have access')).toBeVisible();

  // Adding the second Lawyer opens the door for them.
  await partner.getByRole('button', { name: 'Add to team' }).click();
  await partner.getByRole('dialog').getByLabel('Lawyer or Managing Partner').selectOption({ label: 'Omar Other' });
  await partner.getByRole('dialog').getByRole('button', { name: 'Add to team' }).click();
  await expect(partner.getByRole('main').getByText('Omar Other')).toBeVisible();
  await other.goto(matterUrl);
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Yarn payment recovery');

  // 6. Suspending asks first, then takes effect on the next request.
  await admin.goto(`${firmUrl}/members`);
  await admin.getByRole('button', { name: 'Actions for Omar Other' }).click();
  await admin.getByRole('menuitem', { name: 'Suspend access' }).click();
  const confirm = admin.getByRole('alertdialog');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await other.reload();
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Yarn payment recovery');
  await admin.getByRole('button', { name: 'Actions for Omar Other' }).click();
  await admin.getByRole('menuitem', { name: 'Suspend access' }).click();
  await confirm.getByRole('button', { name: 'Suspend access' }).click();
  await expect(admin.getByRole('row', { name: /Omar Other/u }).getByText('Suspended')).toBeVisible();
  await other.reload();
  await expect(other).toHaveURL(/\/firms/u);
  await expect(other.getByRole('heading', { name: 'No firm access' })).toBeVisible();

  // The last Admin cannot lock the firm out.
  await admin.getByRole('button', { name: 'Actions for Amena Admin' }).click();
  await expect(admin.getByRole('menuitem', { name: 'Suspend access' })).toBeDisabled();
});

test('another firm’s people cannot open this firm', async ({ browser }) => {
  const page = await person(browser);
  await signIn(page, 'partner.b@lexora.test', 'LexoraDevPass1!');
  await page.goto('/orgs/11111111-1111-4111-8111-111111111111/matters');
  await expect(page).toHaveURL(/\/orgs\/22222222-2222-4222-8222-222222222222$/u);
});
