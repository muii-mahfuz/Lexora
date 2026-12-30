'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Building2, CalendarDays, Check, ChevronsUpDown, Ellipsis, Inbox, LayoutDashboard, ListChecks, LogOut, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { LoadError, Skeleton } from '../../components/shared/page';
import { Menu, MenuItem, MenuLine, MenuLink, MenuNote, Tooltip } from '../../components/ui/overlay';
import { getCurrentUser, logout, type SafeAuthContext } from '../../lib/auth-api';
import { cn } from '../../lib/cn';
import { clearDrafts } from '../../lib/drafts';
import { FirmProvider, type FirmValue } from '../../lib/firm-context';
import { initials, sentence } from '../../lib/format';
import { firmPath, firmSections, isCurrentSection, phoneSections, type Section, type SectionKey } from '../../lib/navigation';
import { notify } from '../../lib/notify';
import { useFirmTasks, useIntakes, useInvitations, useNearDates } from '../../lib/queries';
import { useTheme } from '../../lib/theme';
import { useMedia } from '../../lib/use-media';
import { waitingFor } from '../../lib/waiting';
import { BrandMark, Wordmark } from './brand';
import { CommandPalette } from './command-palette';
import { NotificationBell, NotificationNews, NotificationPanel } from './notifications';

const icons: Record<SectionKey, typeof Inbox> = { overview: LayoutDashboard, intake: Inbox, matters: Briefcase, tasks: ListChecks, calendar: CalendarDays, clients: Building2, people: Users };
const SIDEBAR_KEY = 'lexora-sidebar';

interface ShellProps { sections: Section[]; value: FirmValue; context: SafeAuthContext; signOut: () => void; onSearch: () => void; onNews: () => void }

/** How many things in each section wait for this person. */
function useWaitingCounts(value: FirmValue): Partial<Record<SectionKey, number>> {
  const intakes = useIntakes(); const invitations = useInvitations(); const tasks = useFirmTasks(); const dates = useNearDates();
  const counts: Partial<Record<SectionKey, number>> = {};
  for (const item of waitingFor({ intakes: intakes.data, invitations: invitations.data, tasks: tasks.data, dates: dates.data, can: value.can, membershipId: value.firm.membershipId })) counts[item.section] = (counts[item.section] ?? 0) + 1;
  return counts;
}

function FirmItems({ context, current }: { context: SafeAuthContext; current: string }) {
  const router = useRouter();
  return (
    <>
      <MenuNote>{context.memberships.length > 1 ? 'Switch firm' : 'Your firm'}</MenuNote>
      {context.memberships.map((item) => (
        <MenuItem key={item.organizationId} onSelect={() => { if (item.organizationId !== current) router.push(firmPath(item.organizationId)); }}>
          <span className="min-w-0 flex-1 truncate">{item.organizationName}</span>
          {item.organizationId === current && <Check aria-label="Current firm" />}
        </MenuItem>
      ))}
    </>
  );
}

function AccountItems({ email, signOut }: { email: string; signOut: () => void }) {
  const [theme, toggleTheme] = useTheme();
  return (
    <>
      <MenuNote>{email}</MenuNote>
      <MenuItem onSelect={toggleTheme}>{theme === 'dark' ? <Sun /> : <Moon />}{theme === 'dark' ? 'Use light mode' : 'Use dark mode'}</MenuItem>
      <MenuItem onSelect={signOut}><LogOut />Sign out</MenuItem>
    </>
  );
}

const sideControl = 'flex items-center rounded-md text-left transition-colors duration-120 hover:bg-side-ink/8 data-[state=open]:bg-side-ink/8';

function Sidebar({ sections, value, context, signOut, onSearch, onNews, compact, onToggle }: ShellProps & { compact: boolean; onToggle?: () => void }) {
  const pathname = usePathname();
  const counts = useWaitingCounts(value);
  const { firm, identity } = value;
  const shortcut = /mac/iu.test(navigator.platform) ? '⌘K' : 'Ctrl K';
  const search = (
    <button type="button" onClick={onSearch} aria-label="Search this firm" className={cn('flex h-10 w-full items-center gap-2.5 rounded-md bg-side-ink/8 text-sm text-side-muted transition-colors duration-120 hover:bg-side-ink/14 hover:text-side-ink', compact ? 'justify-center' : 'px-3')}>
      <Search className="size-4 shrink-0" aria-hidden="true" />{!compact && <><span>Search</span><kbd className="ml-auto font-sans text-xs" aria-hidden="true">{shortcut}</kbd></>}
    </button>
  );
  return (
    <aside className={cn('on-side sticky top-0 flex h-dvh shrink-0 flex-col bg-side text-side-ink max-md:hidden', compact ? 'w-18' : 'w-60')}>
      <div className={cn('flex h-16 items-center', compact ? 'justify-center' : 'justify-between pr-3 pl-5')}>
        {(!compact || !onToggle) && <Link href={firmPath(value.orgId)} aria-label="Lexora, overview" className="flex items-center gap-2 rounded-sm"><BrandMark onDark />{!compact && <Wordmark />}</Link>}
        {onToggle && <button type="button" aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={onToggle} className="grid size-9 place-items-center rounded-md text-side-muted transition-colors duration-120 hover:bg-side-ink/8 hover:text-side-ink">{compact ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}</button>}
      </div>

      <div className="px-3">{compact ? <Tooltip label="Search">{search}</Tooltip> : search}</div>
      <div className="mt-2 px-3"><NotificationBell variant={compact ? 'compact' : 'wide'} onOpen={onNews} /></div>

      <nav aria-label="Main" className="mt-3 flex-1 overflow-y-auto px-3 pt-1">
        <ul className="grid gap-1">
          {sections.map((section) => {
            const Icon = icons[section.key];
            const current = isCurrentSection(section, pathname);
            const count = counts[section.key];
            const link = (
              <Link href={section.href} aria-current={current ? 'page' : undefined} aria-label={compact ? section.label : undefined} className={cn(
                'relative flex h-10 items-center gap-3 rounded-md text-sm transition-colors duration-120',
                compact ? 'justify-center' : 'px-3',
                current ? 'bg-side-ink/14 font-[600] text-side-ink' : 'text-side-muted hover:bg-side-ink/8 hover:text-side-ink',
              )}>
                <Icon className={cn('size-[18px] shrink-0', current && 'text-mark')} aria-hidden="true" />
                {!compact && <span>{section.label}</span>}
                {!!count && <Badge count={count} className={compact ? 'absolute top-0.5 right-1' : 'ml-auto'} />}
              </Link>
            );
            return <li key={section.key}>{compact ? <Tooltip label={section.label}>{link}</Tooltip> : link}</li>;
          })}
        </ul>
      </nav>

      <div className="grid gap-1 border-t border-side-ink/12 p-3">
        <Menu align="start" trigger={(
          <button type="button" aria-label={`Firm: ${firm.organizationName}`} className={cn(sideControl, 'min-h-12 w-full gap-3 px-2', compact && 'justify-center px-0')}>
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-md border border-side-muted/60 text-xs font-[600]">{initials(firm.organizationName)}</span>
            {!compact && <><span className="min-w-0 flex-1"><span className="line-clamp-2 text-sm leading-[18px] font-[560]">{firm.organizationName}</span></span><ChevronsUpDown className="size-4 shrink-0 text-side-muted" aria-hidden="true" /></>}
          </button>
        )}><FirmItems context={context} current={firm.organizationId} /></Menu>
        <Menu align="start" trigger={(
          <button type="button" aria-label={`Account: ${identity.fullName}`} className={cn(sideControl, 'min-h-12 w-full gap-3 px-2', compact && 'justify-center px-0')}>
            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-side-ink/14 text-xs font-[600]">{initials(identity.fullName)}</span>
            {!compact && <span className="min-w-0 flex-1"><span className="block truncate text-sm leading-5 font-[560]">{identity.fullName}</span><span className="block truncate text-xs text-side-muted">{sentence(firm.role)}</span></span>}
          </button>
        )}><AccountItems email={identity.email} signOut={signOut} /></Menu>
      </div>
    </aside>
  );
}

function Badge({ count, className }: { count: number; className?: string }) {
  return <span className={cn('min-w-5 rounded-full bg-mark px-1.5 text-center text-xs leading-5 font-[640] text-on-mark tabular-nums', className)}>{count}<span className="sr-only"> waiting for you</span></span>;
}

function PhoneTopBar({ value, context, signOut, onSearch, onNews }: ShellProps) {
  const { firm, identity } = value;
  return (
    <header className="on-side sticky top-0 z-30 flex h-14 items-center gap-1 bg-side pr-2 pl-4 text-side-ink md:hidden">
      <Link href={firmPath(value.orgId)} aria-label="Lexora, overview" className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-sm"><BrandMark onDark /><span className="truncate text-sm font-[600]">{firm.organizationName}</span></Link>
      <NotificationBell variant="phone" onOpen={onNews} />
      <button type="button" aria-label="Search this firm" onClick={onSearch} className="grid size-11 shrink-0 place-items-center rounded-md"><Search className="size-5" aria-hidden="true" /></button>
      <Menu trigger={<button type="button" aria-label={`Account: ${identity.fullName}`} className="grid size-11 shrink-0 place-items-center rounded-md"><span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-side-ink/14 text-xs font-[600]">{initials(identity.fullName)}</span></button>}>
        <FirmItems context={context} current={firm.organizationId} />
        <MenuLine />
        <AccountItems email={identity.email} signOut={signOut} />
      </Menu>
    </header>
  );
}

const phoneTab = (current: boolean) => cn('relative grid h-16 content-center justify-items-center gap-1 text-xs focus-visible:-outline-offset-2', current ? 'font-[640] text-primary' : 'text-muted');
const PhoneMark = () => <span aria-hidden="true" className="absolute inset-x-4 top-0 h-0.5 bg-primary" />;

function PhoneTabs({ sections, value }: Pick<ShellProps, 'sections' | 'value'>) {
  const pathname = usePathname();
  const counts = useWaitingCounts(value);
  if (sections.length < 2) return null;
  const { shown, more } = phoneSections(sections);
  const inMore = more.find((section) => isCurrentSection(section, pathname));
  const waitingInMore = more.reduce((sum, section) => sum + (counts[section.key] ?? 0), 0);
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t bg-sheet pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex">
        {shown.map((section) => {
          const Icon = icons[section.key];
          const current = isCurrentSection(section, pathname);
          const count = counts[section.key];
          return (
            <li key={section.key} className="min-w-0 flex-1">
              <Link href={section.href} aria-current={current ? 'page' : undefined} className={phoneTab(current)}>
                {current && <PhoneMark />}
                <Icon className="size-5" aria-hidden="true" /><span>{section.label}</span>
                {!!count && <Badge count={count} className="absolute top-1.5 left-1/2 ml-1.5" />}
              </Link>
            </li>
          );
        })}
        {more.length > 0 && (
          <li className="min-w-0 flex-1">
            <Menu trigger={(
              <button type="button" aria-label={inMore ? `More, now in ${inMore.label}` : 'More'} className={cn(phoneTab(Boolean(inMore)), 'w-full')}>
                {inMore && <PhoneMark />}
                <Ellipsis className="size-5" aria-hidden="true" /><span>More</span>
                {waitingInMore > 0 && <Badge count={waitingInMore} className="absolute top-1.5 left-1/2 ml-1.5" />}
              </button>
            )}>
              {more.map((section) => {
                const Icon = icons[section.key];
                const count = counts[section.key];
                return <MenuLink key={section.key} href={section.href} current={section === inMore}><Icon aria-hidden="true" /><span className="flex-1">{section.label}</span>{!!count && <Badge count={count} />}</MenuLink>;
              })}
            </Menu>
          </li>
        )}
      </ul>
    </nav>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-dvh" role="status">
      <span className="sr-only">Opening your firm</span>
      <div className="w-60 bg-side max-lg:w-18 max-md:hidden" />
      <div className="flex-1 px-8 py-8 max-md:px-4"><Skeleton className="h-8 w-64" /><Skeleton className="mt-8 h-40 w-full" /></div>
    </div>
  );
}

export function FirmShell({ orgId, children }: { orgId: string; children: ReactNode }) {
  const router = useRouter();
  const client = useQueryClient();
  const me = useQuery({ queryKey: ['me'], queryFn: getCurrentUser, staleTime: 60_000 });
  const [compact, setCompact] = useState(false);
  const wide = useMedia('(min-width: 1024px)');
  const [searching, setSearching] = useState(false);
  const [news, setNews] = useState(false);

  useEffect(() => { try { setCompact(localStorage.getItem(SIDEBAR_KEY) === 'compact'); } catch { /* Default width. */ } }, []);

  const firm = me.data?.memberships.find((item) => item.organizationId === orgId);
  const notMember = Boolean(me.data && !firm);
  useEffect(() => { if (notMember) router.replace('/firms'); }, [notMember, router]);

  const value = useMemo<FirmValue | null>(() => {
    if (!me.data || !firm) return null;
    const allowed = new Set(firm.permissions);
    return { orgId, firm, identity: me.data.identity, can: (permission) => allowed.has(permission) };
  }, [firm, me.data, orgId]);

  async function signOut() {
    try {
      await logout();
      clearDrafts();
      client.clear();
      window.location.replace('/login');
    } catch (error) {
      notify.failed(error, 'Could not sign out');
    }
  }

  function toggleCompact() {
    setCompact((now) => {
      try { localStorage.setItem(SIDEBAR_KEY, now ? 'wide' : 'compact'); } catch { /* Lasts for this visit only. */ }
      return !now;
    });
  }

  if (me.isError && !value) return <main className="mx-auto max-w-xl px-4 py-20"><LoadError error={me.error} what="your firm" onRetry={() => void me.refetch()} /></main>;
  if (!value || !me.data) return <ShellSkeleton />;

  const sections = firmSections(orgId, value.firm.permissions);
  const shared: ShellProps = { sections, value, context: me.data, signOut: () => void signOut(), onSearch: () => setSearching(true), onNews: () => setNews(true) };
  return (
    <FirmProvider value={value}>
      <a href="#main" className="fixed top-2 left-2 z-50 -translate-y-16 rounded-md bg-primary px-4 py-2 text-sm text-on-primary transition-transform focus:translate-y-0">Skip to content</a>
      <PhoneTopBar {...shared} />
      <div className="flex min-h-dvh">
        <Sidebar {...shared} compact={compact || !wide} onToggle={wide ? toggleCompact : undefined} />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1320px] min-w-0 flex-1 px-8 pt-8 pb-16 outline-none max-lg:px-6 max-md:px-4 max-md:pt-5 max-md:pb-28">
          {children}
        </main>
      </div>
      <PhoneTabs sections={sections} value={value} />
      <NotificationPanel open={news} onOpenChange={setNews} />
      <NotificationNews />
      <CommandPalette open={searching} onOpenChange={setSearching} sections={sections} signOut={() => void signOut()} />
    </FirmProvider>
  );
}
