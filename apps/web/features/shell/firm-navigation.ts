export interface FirmNavigationItem {
  label: string;
  href: string;
}

// Built from the permissions the server returned, never from a role table in the browser.
export function firmNavigation(orgId: string, permissions: readonly string[]): FirmNavigationItem[] {
  const base = `/orgs/${encodeURIComponent(orgId)}`;
  const allowed = new Set(permissions);
  const items: FirmNavigationItem[] = [
    { label: 'Overview', href: allowed.has('dashboard.view') ? `${base}/dashboard` : base },
  ];
  if (allowed.has('intake.register')) items.push({ label: 'Intake', href: `${base}/intake` });
  if (allowed.has('matter.view')) items.push({ label: 'Matters', href: `${base}/matters` });
  if (allowed.has('client.manage')) items.push({ label: 'Clients', href: `${base}/clients` });
  if (allowed.has('invitation.manage')) items.push({ label: 'People and access', href: `${base}/members` });
  return items;
}

/** A section stays current on its detail pages, such as one intake request. */
export function isCurrentItem(item: FirmNavigationItem, pathname: string, orgId: string): boolean {
  if (item.href === `/orgs/${encodeURIComponent(orgId)}`) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
