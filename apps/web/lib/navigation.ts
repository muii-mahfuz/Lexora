export type SectionKey = 'overview' | 'intake' | 'matters' | 'tasks' | 'calendar' | 'clients' | 'people';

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
  if (allowed.has('matter.view')) {
    sections.push({ key: 'tasks', label: 'Tasks', href: firmPath(orgId, '/tasks') });
    sections.push({ key: 'calendar', label: 'Calendar', href: firmPath(orgId, '/calendar') });
  }
  if (allowed.has('client.manage')) sections.push({ key: 'clients', label: 'Clients', href: firmPath(orgId, '/clients') });
  if (allowed.has('invitation.manage')) sections.push({ key: 'people', label: 'People', href: firmPath(orgId, '/members') });
  return sections;
}

/** A phone has room for five at the bottom. With more, the fifth place opens the rest. */
export function phoneSections(sections: Section[]): { shown: Section[]; more: Section[] } {
  return sections.length <= 5 ? { shown: sections, more: [] } : { shown: sections.slice(0, 4), more: sections.slice(4) };
}

/** A section stays current on its detail pages, such as one intake request. */
export function isCurrentSection(section: Section, pathname: string): boolean {
  if (section.key === 'overview') return pathname === section.href;
  return pathname === section.href || pathname.startsWith(`${section.href}/`);
}

export interface MatterTab {
  label: string;
  href: string;
}

// A feature adds its line here when its page exists under `matters/[matterId]/`. No placeholders.
const built: ReadonlyArray<{ label: string; path: string }> = [
  { label: 'Overview', path: '' },
  { label: 'Tasks', path: '/tasks' },
  { label: 'Court dates', path: '/court-dates' },
  { label: 'Documents', path: '/documents' },
  { label: 'Notes', path: '/notes' },
  { label: 'Timeline', path: '/timeline' },
];

export function matterTabs(orgId: string, matterId: string, tabs = built): MatterTab[] {
  return tabs.map(({ label, path }) => ({ label, href: firmPath(orgId, `/matters/${encodeURIComponent(matterId)}${path}`) }));
}

/** The tab a page belongs to. Overview has the shortest address, so the longest match wins. */
export function currentMatterTab(tabs: MatterTab[], pathname: string): MatterTab | undefined {
  return tabs
    .filter((tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
