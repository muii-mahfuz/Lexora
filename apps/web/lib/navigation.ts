export type SectionKey = 'overview' | 'intake' | 'matters' | 'clients' | 'people';

export interface Section {
  key: SectionKey;
  label: string;
  href: string;
}

export function firmPath(orgId: string, path = ''): string {
  return `/orgs/${encodeURIComponent(orgId)}${path}`;
}

// Built from the permissions the server returned, never from a role table in the browser.
export function firmSections(orgId: string, permissions: readonly string[]): Section[] {
  const allowed = new Set(permissions);
  const sections: Section[] = [{ key: 'overview', label: 'Overview', href: firmPath(orgId) }];
  if (allowed.has('intake.register')) sections.push({ key: 'intake', label: 'Intake', href: firmPath(orgId, '/intake') });
  if (allowed.has('matter.view')) sections.push({ key: 'matters', label: 'Matters', href: firmPath(orgId, '/matters') });
  if (allowed.has('client.manage')) sections.push({ key: 'clients', label: 'Clients', href: firmPath(orgId, '/clients') });
  if (allowed.has('invitation.manage')) sections.push({ key: 'people', label: 'People', href: firmPath(orgId, '/members') });
  return sections;
}

/** A section stays current on its detail pages, such as one intake request. */
export function isCurrentSection(section: Section, pathname: string): boolean {
  if (section.key === 'overview') return pathname === section.href;
  return pathname === section.href || pathname.startsWith(`${section.href}/`);
}
